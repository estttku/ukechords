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

    const frames: number[][] = [];
    const onsets: number[][] = [];
    const contours: number[][] = [];

    type BasicPitchModelArg =
      ConstructorParameters<typeof BasicPitch> extends readonly [infer First, ...unknown[]]
        ? First
        : never;

    const basicPitch = new BasicPitch(Promise.resolve(graphModel) as unknown as BasicPitchModelArg);

    const audioBufferLike = {
      sampleRate: req.sampleRate,
      length: req.samples.length,
      duration: req.samples.length / req.sampleRate,
      numberOfChannels: 1,
      getChannelData: () => req.samples,
    } as unknown as AudioBuffer;

    await basicPitch.evaluateModel(
      audioBufferLike,
      (f, o, c) => {
        frames.push(...f);
        onsets.push(...o);
        contours.push(...c);
      },
      (pct) => {
        const msg: AiWorkerResponse = { id: req.id, type: 'PROGRESS', percent: pct };
        self.postMessage(msg);
      },
    );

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

    const rawNotes: DetectedMidiNote[] = timedNotes.map((n) => ({
      startTimeSec: n.startTimeSeconds,
      durationSec: n.durationSeconds,
      pitchMidi: Math.round(n.pitchMidi),
      amplitude: n.amplitude,
      pitchBends: n.pitchBends,
    }));

    const doneMsg: AiWorkerResponse = { id: req.id, type: 'RESULT', rawNotes };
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
