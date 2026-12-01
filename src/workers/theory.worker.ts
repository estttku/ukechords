import { generateChordVoicings } from '../theory/chord-generator';
import { analyzeChordProgression } from '../theory/progression-analyzer';
import type { ChordVoicing, ProgressionAnalysisResult } from '../types/music';

export type TheoryWorkerRequest =
  | {
      id: string;
      type: 'ANALYZE_PROGRESSION';
      payload: {
        rawInput: string;
        tuningStrings: readonly [string, string, string, string];
      };
    }
  | {
      id: string;
      type: 'GENERATE_VOICINGS';
      payload: {
        chordSymbol: string;
        tuningStrings: readonly [string, string, string, string];
      };
    };

export type TheoryWorkerResponse =
  | {
      id: string;
      type: 'ANALYZE_PROGRESSION_RESULT';
      result: ProgressionAnalysisResult;
    }
  | {
      id: string;
      type: 'GENERATE_VOICINGS_RESULT';
      result: ChordVoicing[];
    };

self.onmessage = (event: MessageEvent<TheoryWorkerRequest>) => {
  const message = event.data;

  if (message.type === 'ANALYZE_PROGRESSION') {
    const result = analyzeChordProgression(message.payload.rawInput, message.payload.tuningStrings);
    const response: TheoryWorkerResponse = {
      id: message.id,
      type: 'ANALYZE_PROGRESSION_RESULT',
      result,
    };
    self.postMessage(response);
  } else if (message.type === 'GENERATE_VOICINGS') {
    const result = generateChordVoicings(
      message.payload.chordSymbol,
      message.payload.tuningStrings,
      12,
    );
    const response: TheoryWorkerResponse = {
      id: message.id,
      type: 'GENERATE_VOICINGS_RESULT',
      result,
    };
    self.postMessage(response);
  }
};
