import type { DetectedMidiNote } from '../audio/midi-encoder';

export interface AiWorkerInferRequest {
  id: string;
  samples: Float32Array;
  sampleRate: number;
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
}

export type AiWorkerResponse =
  | { id: string; type: 'PROGRESS'; percent: number }
  | { id: string; type: 'RESULT'; rawNotes: DetectedMidiNote[] }
  | { id: string; type: 'ERROR'; message: string };
