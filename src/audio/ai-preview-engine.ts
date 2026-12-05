import {
  type DetectedBarChord,
  detectChordsInBars,
  findBestAutoTransposeSemitones,
  transposeMidiNotes,
} from './ai-chord-detect';
import { buildPercussionMidiNotes, detectPercussiveEventsFromSamples } from './ai-percussion';
import { applyAiPostProcessing, type PostProcessSettings } from './ai-postprocess';
import {
  buildMultiTrackMidiBlob,
  type DetectedMidiNote,
  type MidiTrackInput,
} from './midi-encoder';

export interface CachedNeuralSession {
  neuralSignature: string;
  fileName: string;
  channelMode:
    | 'mono'
    | 'stereo-left'
    | 'stereo-right'
    | 'stereo-l-melody-r-accomp'
    | 'stereo-r-melody-l-accomp';
  instrumentPreset:
    | 'all'
    | 'ukulele-high-g'
    | 'ukulele-low-g'
    | 'ukulele-baritone'
    | 'guitar'
    | 'piano';
  minNoteDurationMs: number;
  startSec: number;
  endSec: number;
  totalDurationSec: number;
  primaryRawNotes: DetectedMidiNote[];
  secondaryRawNotes: DetectedMidiNote[] | null;
  mono22kSamples: Float32Array;
}

export interface PreviewAnalysisResult {
  notes: DetectedMidiNote[];
  midiBytes: Uint8Array;
  notesCount: number;
  activeDurationSec: number;
  bpm: number;
  appliedTranspose: number;
  autoSuggestedTranspose: number;
  barChords: DetectedBarChord[];
  uniqueChords: string[];
  totalBars: number;
  barDurationSec: number;
  clippedStartSec: number;
  clippedDurationSec: number;
}

const postProcessResultCache = new Map<string, PreviewAnalysisResult>();
let activeNeuralSession: CachedNeuralSession | null = null;

/**
 * Сохраняет сырой результат прогона нейросети в оперативной памяти (без IndexedDB).
 */
export function storeNeuralSessionInMemory(session: CachedNeuralSession | null): void {
  activeNeuralSession = session;
  postProcessResultCache.clear();
}

/**
 * Возвращает текущую кэшированную сессию нейросети из оперативной памяти.
 */
export function getStoredNeuralSession(): CachedNeuralSession | null {
  return activeNeuralSession;
}

/**
 * Сдвигает все ноты на длительность начальной тишины.
 */
function trimLeadSilence(
  groups: ReadonlyArray<DetectedMidiNote[]>,
  minNoteDurationMs: number,
): number {
  const maxArt = Math.max(0.18, (minNoteDurationMs / 1000) * 1.6);
  for (const g of groups) {
    if (g.length < 2) continue;
    let leadCount = 0;
    let maxEnd = 0;
    for (let i = 0; i < g.length; i += 1) {
      const n = g[i];
      if (!n || n.startTimeSec >= 0.18 || n.durationSec > maxArt) break;
      leadCount += 1;
      maxEnd = Math.max(maxEnd, n.startTimeSec + n.durationSec);
    }
    const nextMain = g[leadCount];
    if (leadCount > 0 && nextMain && nextMain.startTimeSec - maxEnd > 0.25) {
      g.splice(0, leadCount);
    }
  }

  let earliest = Number.POSITIVE_INFINITY;
  for (const g of groups) {
    for (const n of g) {
      if (n.startTimeSec < earliest) earliest = n.startTimeSec;
    }
  }
  if (!Number.isFinite(earliest) || earliest <= 0.001) return 0;

  for (const g of groups) {
    for (const n of g) {
      const shifted = Math.max(0, Number((n.startTimeSec - earliest).toFixed(4)));
      // Убираем микро-отступы < 25 мс у первой ноты, чтобы MuseScore не добавлял паузу в начале 1-го такта
      n.startTimeSec = shifted < 0.025 ? 0 : shifted;
    }
  }
  return earliest;
}

/**
 * Удаляет хвост тишины и изолированные артефакты в конце и возвращает чистую длительность.
 */
function trimTrailSilence(
  groups: ReadonlyArray<DetectedMidiNote[]>,
  minNoteDurationMs: number,
): number {
  const maxArt = Math.max(0.18, (minNoteDurationMs / 1000) * 1.6);
  for (const g of groups) {
    g.sort((a, b) => a.startTimeSec - b.startTimeSec);
    while (g.length >= 2) {
      const last = g.at(-1);
      const prev = g.at(-2);
      if (!last || !prev) break;
      if (
        last.durationSec <= maxArt &&
        last.startTimeSec - (prev.startTimeSec + prev.durationSec) > 0.35
      ) {
        g.pop();
      } else {
        break;
      }
    }
  }

  let latest = 0;
  for (const g of groups) {
    for (const n of g) {
      latest = Math.max(latest, n.startTimeSec + n.durationSec);
    }
  }
  return latest > 0 ? Number(latest.toFixed(2)) : 0;
}

/**
 * Мгновенно строит превью партитуры (по 4 такта) и готовый MIDI-файл из кэша нейросети с учётом текущей постобработки и транспонирования.
 */
export function buildPreviewAndMidiFromCache(
  session: CachedNeuralSession,
  postProcess: PostProcessSettings,
  autoTranspose: boolean,
  manualTranspose: number,
): PreviewAnalysisResult {
  const cacheKey = `${session.neuralSignature}|${JSON.stringify(postProcess)}|${autoTranspose ? 'auto' : `man_${manualTranspose}`}`;
  const hit = postProcessResultCache.get(cacheKey);
  if (hit) {
    return hit;
  }

  const primaryRes = applyAiPostProcessing(
    session.primaryRawNotes,
    session.instrumentPreset,
    postProcess,
  );
  const secondaryRes = session.secondaryRawNotes
    ? applyAiPostProcessing(session.secondaryRawNotes, session.instrumentPreset, postProcess)
    : null;

  const effectiveBpm = primaryRes.detectedBpm;
  const combinedBeforeShift = secondaryRes
    ? Array.of(...primaryRes.notes, ...secondaryRes.notes)
    : primaryRes.notes;

  const autoSuggested = findBestAutoTransposeSemitones(combinedBeforeShift, effectiveBpm);
  const appliedShift = autoTranspose ? autoSuggested : manualTranspose;

  const shiftedPrimary = transposeMidiNotes(primaryRes.notes, appliedShift);
  const shiftedSecondary = secondaryRes
    ? transposeMidiNotes(secondaryRes.notes, appliedShift)
    : null;

  let percNotes: DetectedMidiNote[] = [];
  let cleanPrimary = shiftedPrimary;
  let cleanSecondary = shiftedSecondary;

  if (postProcess.enabled && postProcess.addPercussionTrack) {
    const longTimes = (shiftedSecondary ?? shiftedPrimary)
      .filter((n) => n.durationSec > 0.14)
      .map((n) => n.startTimeSec);
    const events = detectPercussiveEventsFromSamples(session.mono22kSamples, 22050, longTimes);
    percNotes = buildPercussionMidiNotes(events);

    if (events.length > 0) {
      const isPercussionArtifact = (n: DetectedMidiNote): boolean =>
        n.durationSec <= 0.16 &&
        events.some((ev) => Math.abs(ev.timeSec - n.startTimeSec) <= 0.045);

      cleanPrimary = shiftedPrimary.filter((n) => !isPercussionArtifact(n));
      if (shiftedSecondary) {
        cleanSecondary = shiftedSecondary.filter((n) => !isPercussionArtifact(n));
      }
    }
  }

  const groups = cleanSecondary
    ? Array.of(cleanPrimary, cleanSecondary, percNotes)
    : Array.of(cleanPrimary, percNotes);

  const leadShift = trimLeadSilence(groups, session.minNoteDurationMs);
  const activeDur = trimTrailSilence(groups, session.minNoteDurationMs);
  const clippedDuration = Math.max(0.1, session.endSec - session.startSec);

  const allHarmonicNotes = cleanSecondary
    ? Array.of(...cleanPrimary, ...cleanSecondary).sort((a, b) => a.startTimeSec - b.startTimeSec)
    : cleanPrimary;

  const { barChords, uniqueChords } = detectChordsInBars(allHarmonicNotes, effectiveBpm, 4);
  const chordMarkers = barChords.map((c) => ({ timeSec: c.timeSec, symbol: c.symbol }));

  const tracks: MidiTrackInput[] = [];
  let previewScoreNotes = allHarmonicNotes;

  if (cleanSecondary) {
    previewScoreNotes = cleanPrimary;
    tracks.push({
      trackName: 'Melody',
      channel: 0,
      program: 24,
      notes: cleanPrimary,
      chordMarkers,
    });
    tracks.push({
      trackName: 'Accompaniment',
      channel: 1,
      program: 25,
      notes: cleanSecondary,
    });
  } else if (postProcess.enabled && postProcess.splitBassMelody) {
    const cutoff = postProcess.bassSplitMidi ?? 55;
    const melodyOnlyNotes = cleanPrimary.filter((n) => n.pitchMidi >= cutoff);
    const bassOnlyNotes = cleanPrimary.filter((n) => n.pitchMidi < cutoff);
    previewScoreNotes = melodyOnlyNotes;

    tracks.push({
      trackName: 'Melody',
      channel: 0,
      program: 24,
      notes: melodyOnlyNotes,
      chordMarkers,
    });
    tracks.push({
      trackName: 'Bass',
      channel: 1,
      program: 24,
      notes: bassOnlyNotes,
    });
  } else {
    tracks.push({
      trackName: 'Ukulele / Guitar',
      channel: 0,
      program: 24,
      notes: cleanPrimary,
      chordMarkers,
    });
  }

  if (percNotes.length > 0) {
    tracks.push({ trackName: 'Percussion', channel: 9, program: 0, notes: percNotes });
  }

  const midiBytes = buildMultiTrackMidiBlob(tracks, effectiveBpm);
  const barDurationSec = (60 / effectiveBpm) * 4;
  const lastPreviewOnsetSec =
    previewScoreNotes.length > 0 ? Math.max(...previewScoreNotes.map((n) => n.startTimeSec)) : 0;
  const computedTotalBars = Math.max(
    1,
    Math.floor(Math.max(0, lastPreviewOnsetSec - 0.02) / barDurationSec) + 1,
  );

  const result: PreviewAnalysisResult = {
    notes: previewScoreNotes,
    midiBytes,
    notesCount: allHarmonicNotes.length + percNotes.length,
    activeDurationSec: activeDur > 0 ? activeDur : Math.max(0.1, clippedDuration - leadShift),
    bpm: effectiveBpm,
    appliedTranspose: appliedShift,
    autoSuggestedTranspose: autoSuggested,
    barChords,
    uniqueChords,
    totalBars: computedTotalBars,
    barDurationSec,
    clippedStartSec: session.startSec + leadShift,
    clippedDurationSec: Math.max(0.1, clippedDuration - leadShift),
  };

  postProcessResultCache.set(cacheKey, result);
  return result;
}
