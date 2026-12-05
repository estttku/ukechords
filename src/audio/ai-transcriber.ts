import type { AiChannelMode } from '../types/music';
import { aiWorkerClient } from '../workers/ai-worker-client';
import { detectChordsInBars, transposeMidiNotes } from './ai-chord-detect';
import { buildPercussionMidiNotes, detectPercussiveEventsFromSamples } from './ai-percussion';
import { applyAiPostProcessing, type PostProcessSettings } from './ai-postprocess';
import type { AiTranscriptionController } from './ai-task-control';
import {
  buildMultiTrackMidiBlob,
  type DetectedMidiNote,
  type MidiTrackInput,
} from './midi-encoder';

/**
 * Сдвигает все ноты влево на длительность начальной тишины, оставляя микро-отступ 20 мс перед первой атакой.
 */
function trimLeadingSilenceOffset(
  noteGroups: ReadonlyArray<DetectedMidiNote[]>,
  minNoteDurationMs = 80,
): number {
  const maxArtifactDurSec = Math.max(0.18, (minNoteDurationMs / 1000) * 1.6);

  // Удаляем стартовые артефакты/щелчки в первые 180 мс, если за ними следует пауза > 0.25 с
  for (const group of noteGroups) {
    if (group.length < 2) continue;
    let leadClusterCount = 0;
    let maxClusterEnd = 0;

    for (let i = 0; i < group.length; i += 1) {
      const n = group[i];
      if (!n || n.startTimeSec >= 0.18 || n.durationSec > maxArtifactDurSec) {
        break;
      }
      leadClusterCount += 1;
      const endSec = n.startTimeSec + n.durationSec;
      if (endSec > maxClusterEnd) {
        maxClusterEnd = endSec;
      }
    }

    const nextMainNote = group[leadClusterCount];
    if (leadClusterCount > 0 && nextMainNote && nextMainNote.startTimeSec - maxClusterEnd > 0.25) {
      group.splice(0, leadClusterCount);
    }
  }

  let earliestSec = Number.POSITIVE_INFINITY;
  for (const group of noteGroups) {
    for (const note of group) {
      if (note.startTimeSec < earliestSec) {
        earliestSec = note.startTimeSec;
      }
    }
  }

  if (!Number.isFinite(earliestSec) || earliestSec <= 0.001) {
    return 0;
  }

  const shiftSec = earliestSec;
  for (const group of noteGroups) {
    for (const note of group) {
      note.startTimeSec = Math.max(0, Number((note.startTimeSec - shiftSec).toFixed(4)));
    }
  }
  return shiftSec;
}

/**
 * Удаляет изолированные фантомные ноты в конце трека после паузы и возвращает фактическую длительность звучания.
 */
function trimTrailingSilenceAndArtifacts(
  noteGroups: ReadonlyArray<DetectedMidiNote[]>,
  minNoteDurationMs = 80,
): number {
  const maxArtifactDurSec = Math.max(0.18, (minNoteDurationMs / 1000) * 1.6);

  for (const group of noteGroups) {
    group.sort((a, b) => a.startTimeSec - b.startTimeSec);
    while (group.length >= 2) {
      const last = group.at(-1);
      const prev = group.at(-2);
      if (!last || !prev) break;

      const prevEndSec = prev.startTimeSec + prev.durationSec;
      const trailingGapSec = last.startTimeSec - prevEndSec;
      if (last.durationSec <= maxArtifactDurSec && trailingGapSec > 0.35) {
        group.pop();
      } else {
        break;
      }
    }
  }

  let latestEndSec = 0;
  for (const group of noteGroups) {
    for (const note of group) {
      const endSec = note.startTimeSec + note.durationSec;
      if (endSec > latestEndSec) {
        latestEndSec = endSec;
      }
    }
  }

  return latestEndSec > 0 ? Number(latestEndSec.toFixed(2)) : 0;
}

export interface TranscriptionOptions {
  channelMode: AiChannelMode;
  removeCenterVocal?: boolean;
  vocalCancelDepth?: number;
  onsetThreshold: number;
  frameThreshold: number;
  minNoteDurationMs: number;
  instrumentPreset:
    | 'all'
    | 'ukulele-high-g'
    | 'ukulele-low-g'
    | 'ukulele-baritone'
    | 'guitar'
    | 'piano';
  postProcess: PostProcessSettings;
  startSec?: number;
  endSec?: number;
  transposeSemitones?: number;
}

export interface TranscriptionOutput {
  midiBytes: Uint8Array;
  notesCount: number;
  durationSec: number;
  primaryRawNotes: DetectedMidiNote[];
  secondaryRawNotes: DetectedMidiNote[] | null;
  mono22kSamples: Float32Array;
}

/**
 * Ресемплирует выбранный канал и временной диапазон [startSec..endSec] в моно-буфер 22050 Гц.
 */
async function renderTrimmedChannel22k(
  decoded: AudioBuffer,
  sourceMode: 'mono' | 'left' | 'right' | 'side',
  startSec: number,
  endSec: number,
  vocalCancelDepth = 1.0,
): Promise<AudioBuffer> {
  const targetSampleRate = 22050;
  const safeStart = Math.max(0, Math.min(decoded.duration, startSec));
  const safeEnd = Math.max(safeStart + 0.1, Math.min(decoded.duration, endSec));
  const startSample = Math.floor(safeStart * decoded.sampleRate);
  const endSample = Math.min(decoded.length, Math.ceil(safeEnd * decoded.sampleRate));
  const sliceLen = Math.max(1, endSample - startSample);

  const targetLength = Math.max(1, Math.ceil((sliceLen / decoded.sampleRate) * targetSampleRate));
  const offlineCtx = new OfflineAudioContext(1, targetLength, targetSampleRate);

  const singleChannel = offlineCtx.createBuffer(1, sliceLen, decoded.sampleRate);
  const out = singleChannel.getChannelData(0);
  const left = decoded.getChannelData(0);
  const right = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : left;

  if (sourceMode === 'side' && decoded.numberOfChannels > 1) {
    // Однополюсный фильтр ~140 Гц сохраняет моно-бас, вычитая только вокальный диапазон
    const alpha = Math.min(1, (2 * Math.PI * 140) / decoded.sampleRate);
    let lowMid = 0;
    let peakSide = 0;

    for (let i = 0; i < sliceLen; i += 1) {
      const srcIdx = startSample + i;
      const lVal = left[srcIdx] ?? 0;
      const rVal = right[srcIdx] ?? 0;
      const mid = (lVal + rVal) * 0.5;
      lowMid += alpha * (mid - lowMid);

      const sideVal = (lVal - vocalCancelDepth * rVal) * 0.5 + lowMid * vocalCancelDepth * 0.6;
      out[i] = sideVal;
      const absVal = Math.abs(sideVal);
      if (absVal > peakSide) peakSide = absVal;
    }

    // Если трек оказался «двойным моно» (разность близка к нулю), откатываемся на обычный моно-микс
    if (peakSide < 0.002) {
      for (let i = 0; i < sliceLen; i += 1) {
        const srcIdx = startSample + i;
        out[i] = ((left[srcIdx] ?? 0) + (right[srcIdx] ?? 0)) * 0.5;
      }
    } else if (peakSide < 0.75) {
      // Нормализуем громкость оставшихся инструментов, чтобы нейросеть уверенно видела атаки
      const boost = Math.min(6, 0.85 / peakSide);
      for (let i = 0; i < sliceLen; i += 1) {
        out[i] = Math.max(-1, Math.min(1, (out[i] ?? 0) * boost));
      }
    }
  } else {
    for (let i = 0; i < sliceLen; i += 1) {
      const srcIdx = startSample + i;
      const lVal = left[srcIdx] ?? 0;
      const rVal = right[srcIdx] ?? 0;
      if (sourceMode === 'left') {
        out[i] = lVal;
      } else if (sourceMode === 'right') {
        out[i] = rVal;
      } else {
        out[i] = (lVal + rVal) * 0.5;
      }
    }
  }

  // Плавный вход 15 мс убирает щелчок среза на нулевом сэмпле при обрезке фрагмента
  const fadeSamples = Math.min(sliceLen, Math.floor(decoded.sampleRate * 0.015));
  for (let i = 0; i < fadeSamples; i += 1) {
    out[i] = (out[i] ?? 0) * (i / Math.max(1, fadeSamples));
  }

  const src = offlineCtx.createBufferSource();
  src.buffer = singleChannel;
  src.connect(offlineCtx.destination);
  src.start(0);

  return await offlineCtx.startRendering();
}

interface CachedNeuralOutput {
  cacheKey: string;
  rawNotes: DetectedMidiNote[];
}

const neuralCacheByChannel = new Map<string, CachedNeuralOutput>();
let lastCachedBufferRef: AudioBuffer | null = null;

/**
 * Возвращает сырые ноты нейросети из кэша или запускает фоновый Web Worker при изменении входных параметров.
 */
async function getOrInferRawNotes(
  sourceBufferRef: AudioBuffer,
  channelTag: string,
  audioBuffer22k: AudioBuffer,
  options: TranscriptionOptions,
  controller: AiTranscriptionController,
  onSubProgress: (pct: number) => void,
): Promise<DetectedMidiNote[]> {
  if (lastCachedBufferRef !== sourceBufferRef) {
    neuralCacheByChannel.clear();
    lastCachedBufferRef = sourceBufferRef;
  }

  const startSec = options.startSec ?? 0;
  const endSec = options.endSec ?? sourceBufferRef.duration;
  const vcTag = options.removeCenterVocal
    ? `vc_${(options.vocalCancelDepth ?? 1).toFixed(2)}`
    : 'vc_off';
  const cacheKey = `${channelTag}|${startSec.toFixed(1)}-${endSec.toFixed(1)}|${vcTag}|${options.instrumentPreset}|${options.onsetThreshold}|${options.frameThreshold}|${options.minNoteDurationMs}`;

  const hit = neuralCacheByChannel.get(cacheKey);
  if (hit) {
    onSubProgress(1);
    return hit.rawNotes.map((n) => ({ ...n }));
  }

  const workerRawNotes = await aiWorkerClient.inferInWorker(
    {
      samples: audioBuffer22k.getChannelData(0),
      sampleRate: audioBuffer22k.sampleRate,
      onsetThreshold: options.onsetThreshold,
      frameThreshold: options.frameThreshold,
      minNoteDurationMs: options.minNoteDurationMs,
      instrumentPreset: options.instrumentPreset,
    },
    controller,
    onSubProgress,
  );

  if (workerRawNotes === null) {
    throw new Error('Web Worker is unavailable in this browser');
  }

  neuralCacheByChannel.set(cacheKey, {
    cacheKey,
    rawNotes: workerRawNotes.map((n) => ({ ...n })),
  });
  return workerRawNotes;
}

/**
 * Запускает инференс (или берёт из кэша) и применяет актуальные настройки постобработки.
 */
async function inferNotesFromBuffer(
  sourceBufferRef: AudioBuffer,
  channelTag: string,
  audioBuffer22k: AudioBuffer,
  options: TranscriptionOptions,
  controller: AiTranscriptionController,
  onSubProgress: (pct: number) => void,
): Promise<{ notes: DetectedMidiNote[]; detectedBpm: number }> {
  controller.checkpoint();

  const rawNotes = await getOrInferRawNotes(
    sourceBufferRef,
    channelTag,
    audioBuffer22k,
    options,
    controller,
    onSubProgress,
  );

  controller.checkpoint();
  return applyAiPostProcessing(rawNotes, options.instrumentPreset, options.postProcess);
}

/**
 * Выполняет полифоническую транскрибацию выбранного фрагмента аудио/видео в MIDI в фоновом потоке.
 */
export async function transcribeDecodedAudioToMidi(
  decoded: AudioBuffer,
  options: TranscriptionOptions,
  controller: AiTranscriptionController,
  onProgress: (percent: number) => void,
): Promise<TranscriptionOutput> {
  controller.checkpoint();
  onProgress(8);

  const startSec = options.startSec ?? 0;
  const endSec = options.endSec ?? decoded.duration;
  const clippedDuration = Math.max(0.1, endSec - startSec);
  const wantPercussion = options.postProcess.enabled && options.postProcess.addPercussionTrack;

  const useVocalCancel = Boolean(options.removeCenterVocal);
  const isDualStereo =
    !useVocalCancel &&
    (options.channelMode === 'stereo-l-melody-r-accomp' ||
      options.channelMode === 'stereo-r-melody-l-accomp');

  if (isDualStereo) {
    const melodySide = options.channelMode === 'stereo-l-melody-r-accomp' ? 'left' : 'right';
    const accompSide = melodySide === 'left' ? 'right' : 'left';

    const melodyBuf = await renderTrimmedChannel22k(decoded, melodySide, startSec, endSec);
    const accompBuf = await renderTrimmedChannel22k(decoded, accompSide, startSec, endSec);
    onProgress(16);

    const melodyRes = await inferNotesFromBuffer(
      decoded,
      `dual_${melodySide}`,
      melodyBuf,
      options,
      controller,
      (p) => onProgress(16 + Math.round(p * 38)),
    );

    const accompRes = await inferNotesFromBuffer(
      decoded,
      `dual_${accompSide}`,
      accompBuf,
      options,
      controller,
      (p) => onProgress(54 + Math.round(p * 38)),
    );

    controller.checkpoint();
    onProgress(95);

    const effectiveBpm = melodyRes.detectedBpm;
    let percNotes: DetectedMidiNote[] = [];
    if (wantPercussion) {
      const longTimes = Array.of(...melodyRes.notes, ...accompRes.notes)
        .filter((n) => n.durationSec > 0.14)
        .map((n) => n.startTimeSec);
      const percEvents = detectPercussiveEventsFromSamples(
        accompBuf.getChannelData(0),
        22050,
        longTimes,
      );
      percNotes = buildPercussionMidiNotes(percEvents);
    }

    const shiftSemi = options.transposeSemitones ?? 0;
    const shiftedMelody = transposeMidiNotes(melodyRes.notes, shiftSemi);
    const shiftedAccomp = transposeMidiNotes(accompRes.notes, shiftSemi);

    const stereoGroups = Array.of(shiftedMelody, shiftedAccomp, percNotes);
    const trimmedLeadSec = trimLeadingSilenceOffset(stereoGroups, options.minNoteDurationMs);
    const activeDurationSec = trimTrailingSilenceAndArtifacts(
      stereoGroups,
      options.minNoteDurationMs,
    );

    const { barChords } = detectChordsInBars(
      Array.of(...shiftedMelody, ...shiftedAccomp),
      effectiveBpm,
      4,
    );
    const chordMarkers = barChords.map((c) => ({ timeSec: c.timeSec, symbol: c.symbol }));

    const tracks: MidiTrackInput[] = Array.of(
      { trackName: 'Melody', channel: 0, program: 24, notes: shiftedMelody, chordMarkers },
      { trackName: 'Accompaniment', channel: 1, program: 25, notes: shiftedAccomp },
    );
    if (percNotes.length > 0) {
      tracks.push({ trackName: 'Percussion', channel: 9, program: 0, notes: percNotes });
    }

    const rawPrimaryCopy = await getOrInferRawNotes(
      decoded,
      `dual_${melodySide}`,
      melodyBuf,
      options,
      controller,
      () => {},
    );
    const rawSecondaryCopy = await getOrInferRawNotes(
      decoded,
      `dual_${accompSide}`,
      accompBuf,
      options,
      controller,
      () => {},
    );

    const midiBytes = buildMultiTrackMidiBlob(tracks, effectiveBpm);
    onProgress(100);
    return {
      midiBytes,
      notesCount: shiftedMelody.length + shiftedAccomp.length + percNotes.length,
      durationSec:
        activeDurationSec > 0 ? activeDurationSec : Math.max(0.1, clippedDuration - trimmedLeadSec),
      primaryRawNotes: rawPrimaryCopy,
      secondaryRawNotes: rawSecondaryCopy,
      mono22kSamples: accompBuf.getChannelData(0),
    };
  }

  const singleSide = useVocalCancel
    ? 'side'
    : options.channelMode === 'stereo-left'
      ? 'left'
      : options.channelMode === 'stereo-right'
        ? 'right'
        : 'mono';

  const singleBuf = await renderTrimmedChannel22k(
    decoded,
    singleSide,
    startSec,
    endSec,
    options.vocalCancelDepth ?? 1.0,
  );
  onProgress(15);

  const res = await inferNotesFromBuffer(
    decoded,
    `single_${singleSide}`,
    singleBuf,
    options,
    controller,
    (p) => onProgress(15 + Math.round(p * 77)),
  );

  controller.checkpoint();
  onProgress(95);

  const effectiveBpm = res.detectedBpm;
  const shouldSplitBass = options.postProcess.enabled && options.postProcess.splitBassMelody;
  const splitCutoffMidi = options.postProcess.bassSplitMidi ?? 55;

  let percNotes: DetectedMidiNote[] = [];
  if (wantPercussion) {
    const longTimes = res.notes.filter((n) => n.durationSec > 0.14).map((n) => n.startTimeSec);
    const percEvents = detectPercussiveEventsFromSamples(
      singleBuf.getChannelData(0),
      22050,
      longTimes,
    );
    percNotes = buildPercussionMidiNotes(percEvents);
  }

  const shiftSemi = options.transposeSemitones ?? 0;
  const shiftedSingleNotes = transposeMidiNotes(res.notes, shiftSemi);

  const singleGroups = Array.of(shiftedSingleNotes, percNotes);
  const trimmedLeadSec = trimLeadingSilenceOffset(singleGroups, options.minNoteDurationMs);
  const activeDurationSec = trimTrailingSilenceAndArtifacts(
    singleGroups,
    options.minNoteDurationMs,
  );

  const { barChords } = detectChordsInBars(shiftedSingleNotes, effectiveBpm, 4);
  const chordMarkers = barChords.map((c) => ({ timeSec: c.timeSec, symbol: c.symbol }));

  const tracks: MidiTrackInput[] = [];
  if (shouldSplitBass) {
    tracks.push({
      trackName: 'Melody',
      channel: 0,
      program: 24,
      notes: shiftedSingleNotes.filter((n) => n.pitchMidi >= splitCutoffMidi),
      chordMarkers,
    });
    tracks.push({
      trackName: 'Bass',
      channel: 1,
      program: 24,
      notes: shiftedSingleNotes.filter((n) => n.pitchMidi < splitCutoffMidi),
    });
  } else {
    tracks.push({
      trackName: 'Ukulele / Guitar',
      channel: 0,
      program: 24,
      notes: shiftedSingleNotes,
      chordMarkers,
    });
  }

  if (percNotes.length > 0) {
    tracks.push({ trackName: 'Percussion', channel: 9, program: 0, notes: percNotes });
  }

  const rawSingleCopy = await getOrInferRawNotes(
    decoded,
    `single_${singleSide}`,
    singleBuf,
    options,
    controller,
    () => {},
  );

  const midiBytes = buildMultiTrackMidiBlob(tracks, effectiveBpm);

  onProgress(100);
  return {
    midiBytes,
    notesCount: shiftedSingleNotes.length + percNotes.length,
    durationSec:
      activeDurationSec > 0 ? activeDurationSec : Math.max(0.1, clippedDuration - trimmedLeadSec),
    primaryRawNotes: rawSingleCopy,
    secondaryRawNotes: null,
    mono22kSamples: singleBuf.getChannelData(0),
  };
}
