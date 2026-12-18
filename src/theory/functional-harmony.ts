import { Key, Note } from '@tonaljs/tonal';

export interface FunctionalChordSuggestion {
  symbol: string;
  roman: string;
  isPrimary: boolean;
}

export interface FunctionalHarmonyGroups {
  tonicMain: FunctionalChordSuggestion[];
  subdominantMain: FunctionalChordSuggestion[];
  dominantMain: FunctionalChordSuggestion[];
  tonicGroup: FunctionalChordSuggestion[];
  subdominantGroup: FunctionalChordSuggestion[];
  dominantGroup: FunctionalChordSuggestion[];
}

/**
 * Возвращает полный набор главных и побочных аккордов по функциональным группам для заданной тональности.
 */
export function getFunctionalHarmonyGroups(detectedKey: string): FunctionalHarmonyGroups {
  const parts = detectedKey.trim().split(/\s+/);
  const tonic = parts.at(0) ?? 'C';
  const isMinor = parts.at(1) === 'minor';

  if (isMinor) {
    const info = Key.minorKey(tonic);
    const scale = info.natural.scale;
    const d1 = scale.at(0) ?? tonic;
    const d2 = scale.at(1) ?? Note.pitchClass(Note.transpose(tonic, '2M'));
    const d3 = scale.at(2) ?? Note.pitchClass(Note.transpose(tonic, '3m'));
    const d4 = scale.at(3) ?? Note.pitchClass(Note.transpose(tonic, '4P'));
    const d5 = scale.at(4) ?? Note.pitchClass(Note.transpose(tonic, '5P'));
    const d6 = scale.at(5) ?? Note.pitchClass(Note.transpose(tonic, '6m'));
    const d7 = scale.at(6) ?? Note.pitchClass(Note.transpose(tonic, '7m'));

    return {
      tonicMain: Array.of(
        { symbol: `${d1}m`, roman: 'i', isPrimary: true },
        { symbol: `${d1}m7`, roman: 'i7', isPrimary: true },
      ),
      subdominantMain: Array.of(
        { symbol: `${d4}m`, roman: 'iv', isPrimary: true },
        { symbol: `${d4}m7`, roman: 'iv7', isPrimary: true },
      ),
      dominantMain: Array.of(
        { symbol: d5, roman: 'V', isPrimary: true },
        { symbol: `${d5}7`, roman: 'V7', isPrimary: true },
        { symbol: `${d5}m`, roman: 'v', isPrimary: true },
      ),
      tonicGroup: Array.of(
        { symbol: d3, roman: 'III', isPrimary: false },
        { symbol: `${d3}maj7`, roman: 'IIImaj7', isPrimary: false },
      ),
      subdominantGroup: Array.of(
        { symbol: `${d2}dim`, roman: 'ii°', isPrimary: false },
        { symbol: `${d2}m7b5`, roman: 'iiø7', isPrimary: false },
        { symbol: d6, roman: 'VI', isPrimary: false },
        { symbol: `${d6}maj7`, roman: 'VImaj7', isPrimary: false },
      ),
      dominantGroup: Array.of(
        { symbol: d7, roman: 'VII', isPrimary: false },
        { symbol: `${d7}7`, roman: 'VII7', isPrimary: false },
      ),
    };
  }

  const info = Key.majorKey(tonic);
  const scale = info.scale;
  const d1 = scale.at(0) ?? tonic;
  const d2 = scale.at(1) ?? Note.pitchClass(Note.transpose(tonic, '2M'));
  const d3 = scale.at(2) ?? Note.pitchClass(Note.transpose(tonic, '3M'));
  const d4 = scale.at(3) ?? Note.pitchClass(Note.transpose(tonic, '4P'));
  const d5 = scale.at(4) ?? Note.pitchClass(Note.transpose(tonic, '5P'));
  const d6 = scale.at(5) ?? Note.pitchClass(Note.transpose(tonic, '6M'));
  const d7 = scale.at(6) ?? Note.pitchClass(Note.transpose(tonic, '7M'));

  return {
    tonicMain: Array.of(
      { symbol: d1, roman: 'I', isPrimary: true },
      { symbol: `${d1}maj7`, roman: 'Imaj7', isPrimary: true },
    ),
    subdominantMain: Array.of(
      { symbol: d4, roman: 'IV', isPrimary: true },
      { symbol: `${d4}maj7`, roman: 'IVmaj7', isPrimary: true },
    ),
    dominantMain: Array.of(
      { symbol: d5, roman: 'V', isPrimary: true },
      { symbol: `${d5}7`, roman: 'V7', isPrimary: true },
    ),
    tonicGroup: Array.of(
      { symbol: `${d6}m`, roman: 'vi', isPrimary: false },
      { symbol: `${d6}m7`, roman: 'vi7', isPrimary: false },
      { symbol: `${d3}m`, roman: 'iii', isPrimary: false },
    ),
    subdominantGroup: Array.of(
      { symbol: `${d2}m`, roman: 'ii', isPrimary: false },
      { symbol: `${d2}m7`, roman: 'ii7', isPrimary: false },
    ),
    dominantGroup: Array.of(
      { symbol: `${d7}dim`, roman: 'vii°', isPrimary: false },
      { symbol: `${d7}m7b5`, roman: 'viiø7', isPrimary: false },
    ),
  };
}
