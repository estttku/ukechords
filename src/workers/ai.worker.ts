// Обеспечиваем совместимость UMD-бандла tf.min.js в среде Web Worker, где отсутствует глобальный объект window
if (typeof (globalThis as { window?: unknown }).window === 'undefined') {
  (globalThis as { window?: unknown }).window = globalThis;
}

import {
  addPitchBendsToNoteEvents,
  BasicPitch,
  noteFramesToTime,
  outputToNotesPoly,
} from '@spotify/basic-pitch';
import * as tf from '@tensorflow/tfjs';

import type { DetectedMidiNote } from '../audio/midi-encoder';
import type { AiWorkerInferRequest, AiWorkerResponse } from './ai-worker-types';

export type { AiWorkerInferRequest, AiWorkerResponse };

let cachedModelPromise: Promise<tf.GraphModel> | null = null;

function decodeBase64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function ensureTfBackendReady(): Promise<void> {
  await tf.ready();
  const registered = Object.keys(tf.engine().registryFactory);
  if (!tf.getBackend()) {
    const preferred = registered.includes('webgl') ? 'webgl' : (registered.at(0) ?? 'cpu');
    await tf.setBackend(preferred);
  }
  await tf.ready();
}

async function getEmbeddedBasicPitchModel(): Promise<tf.GraphModel> {
  if (cachedModelPromise) {
    return cachedModelPromise;
  }

  cachedModelPromise = (async () => {
    await ensureTfBackendReady();

    if (
      typeof __BASIC_PITCH_MODEL_JSON__ !== 'undefined' &&
      typeof __BASIC_PITCH_SHARD_B64__ !== 'undefined'
    ) {
      const parsedJson = JSON.parse(__BASIC_PITCH_MODEL_JSON__) as {
        modelTopology: tf.io.ModelJSON['modelTopology'];
        weightsManifest: Array<{ weights: tf.io.WeightsManifestEntry[] }>;
      };
      const weightSpecs = parsedJson.weightsManifest.flatMap((group) => group.weights);
      const weightData = decodeBase64ToArrayBuffer(__BASIC_PITCH_SHARD_B64__);

      const memoryHandler: tf.io.IOHandler = {
        load: async () => ({
          modelTopology: parsedJson.modelTopology,
          weightSpecs,
          weightData,
        }),
      };

      return await tf.loadGraphModel(memoryHandler);
    }

    return await tf.loadGraphModel('/node_modules/@spotify/basic-pitch/model/model.json');
  })();

  return cachedModelPromise;
}

self.onmessage = async (event: MessageEvent<AiWorkerInferRequest>): Promise<void> => {
  const req = event.data;
  try {
    const graphModel = await getEmbeddedBasicPitchModel();

    type BasicPitchModelArg =
      ConstructorParameters<typeof BasicPitch> extends readonly [infer First, ...unknown[]]
        ? First
        : never;

    const basicPitch = new BasicPitch(Promise.resolve(graphModel) as unknown as BasicPitchModelArg);

    const minNoteLenFrames = Math.max(2, Math.round(req.minNoteDurationMs / 11.6));
    const minFreqHz =
      req.instrumentPreset === 'ukulele-high-g'
        ? 245
        : req.instrumentPreset === 'ukulele-low-g'
          ? 185
          : req.instrumentPreset === 'ukulele-baritone'
            ? 138
            : req.instrumentPreset === 'guitar'
              ? 75
              : null;
    const maxFreqHz = req.instrumentPreset.startsWith('ukulele')
      ? 1400
      : req.instrumentPreset === 'guitar'
        ? 2100
        : 4200;

    // Разбиваем длинный трек на чанки по 30 секунд с перекрытием 1 сек, чтобы не превышать лимит текстуры GPU
    const maxChunkSamples = Math.floor(req.sampleRate * 30);
    const overlapSamples = Math.floor(req.sampleRate * 1.0);
    const stepSamples = Math.max(1, maxChunkSamples - overlapSamples);
    const totalSamples = req.samples.length;

    const chunkRanges: Array<{ start: number; end: number }> = [];
    if (totalSamples <= maxChunkSamples) {
      chunkRanges.push({ start: 0, end: totalSamples });
    } else {
      for (let pos = 0; pos < totalSamples; pos += stepSamples) {
        const end = Math.min(totalSamples, pos + maxChunkSamples);
        chunkRanges.push({ start: pos, end });
        if (end >= totalSamples) break;
      }
    }

    const allRawNotes: DetectedMidiNote[] = [];

    for (let cIdx = 0; cIdx < chunkRanges.length; cIdx += 1) {
      const range = chunkRanges[cIdx];
      if (!range) continue;

      const chunkSamples = req.samples.subarray(range.start, range.end);
      const chunkOffsetSec = range.start / req.sampleRate;
      const isLastChunk = cIdx === chunkRanges.length - 1;
      // Граница стыка в середине зоны перекрытия
      const seamSec = (range.start + stepSamples + overlapSamples * 0.5) / req.sampleRate;

      const frames: number[][] = [];
      const onsets: number[][] = [];
      const contours: number[][] = [];

      const audioBufferLike = {
        sampleRate: req.sampleRate,
        length: chunkSamples.length,
        duration: chunkSamples.length / req.sampleRate,
        numberOfChannels: 1,
        getChannelData: () => chunkSamples,
      } as unknown as AudioBuffer;

      await basicPitch.evaluateModel(
        audioBufferLike,
        (f, o, c) => {
          frames.push(...f);
          onsets.push(...o);
          contours.push(...c);
        },
        (pct) => {
          const overall = (cIdx + pct) / chunkRanges.length;
          const msg: AiWorkerResponse = { id: req.id, type: 'PROGRESS', percent: overall };
          self.postMessage(msg);
        },
      );

      const polyNotes = outputToNotesPoly(
        frames,
        onsets,
        req.onsetThreshold,
        req.frameThreshold,
        minNoteLenFrames,
        true,
        maxFreqHz,
        minFreqHz,
        true,
      );

      const notesWithBends = addPitchBendsToNoteEvents(contours, polyNotes);
      const timedNotes = noteFramesToTime(notesWithBends);

      for (const n of timedNotes) {
        const absStartSec = n.startTimeSeconds + chunkOffsetSec;
        const absEndSec = absStartSec + n.durationSeconds;
        const pitchMidi = Math.round(n.pitchMidi);

        // Если это не последний чанк и нота началась далеко за серединой перекрытия — её заберёт следующий чанк
        if (!isLastChunk && absStartSec >= seamSec) {
          continue;
        }

        // Проверяем, не является ли эта нота дублем или продолжением ноты из предыдущего чанка в зоне стыка
        if (cIdx > 0 && absStartSec <= chunkOffsetSec + 1.1) {
          const existingSame = allRawNotes.find(
            (prev) =>
              prev.pitchMidi === pitchMidi && Math.abs(prev.startTimeSec - absStartSec) <= 0.08,
          );
          if (existingSame) {
            const mergedEnd = Math.max(
              existingSame.startTimeSec + existingSame.durationSec,
              absEndSec,
            );
            existingSame.durationSec = mergedEnd - existingSame.startTimeSec;
            existingSame.amplitude = Math.max(existingSame.amplitude, n.amplitude);
            continue;
          }

          // Склеиваем длинную ноту, которая началась до границы нового чанка и продолжилась в нём
          const continuedNote = allRawNotes.find(
            (prev) =>
              prev.pitchMidi === pitchMidi &&
              prev.startTimeSec < absStartSec &&
              prev.startTimeSec + prev.durationSec >= absStartSec - 0.12,
          );
          if (continuedNote) {
            const mergedEnd = Math.max(
              continuedNote.startTimeSec + continuedNote.durationSec,
              absEndSec,
            );
            continuedNote.durationSec = mergedEnd - continuedNote.startTimeSec;
            continue;
          }
        }

        allRawNotes.push({
          startTimeSec: absStartSec,
          durationSec: n.durationSeconds,
          pitchMidi,
          amplitude: n.amplitude,
          pitchBends: n.pitchBends,
        });
      }
    }

    const doneMsg: AiWorkerResponse = { id: req.id, type: 'RESULT', rawNotes: allRawNotes };
    self.postMessage(doneMsg);
  } catch (err) {
    const errMsg: AiWorkerResponse = {
      id: req.id,
      type: 'ERROR',
      message: err instanceof Error ? err.message : 'AI Worker inference failed',
    };
    self.postMessage(errMsg);
  }
};
