import { Note } from '@tonaljs/tonal';
import type { ChordVoicing } from '../types/music';
import { getChromaAtFret } from './fretboard-math';

export interface MovableBarrePreset {
  id: string;
  label: string;
  quality: 'maj' | 'm' | '7' | 'm7';
  anchorStringIndex: 0 | 1 | 2 | 3;
  anchorStringName: 'G' | 'C' | 'E' | 'A';
  baseFrets: readonly [number, number, number, number];
  fingers: readonly [number, number, number, number];
  barreFrom: number;
  barreTo: number;
}

export const MOVABLE_BARRE_SHAPES: readonly MovableBarrePreset[] = Array.of(
  {
    id: 'bb-major',
    label: 'A-Shape Major',
    quality: 'maj',
    anchorStringIndex: 3,
    anchorStringName: 'A',
    baseFrets: Array.of(3, 2, 1, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(3, 2, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 2,
    barreTo: 3,
  },
  {
    id: 'e-shape-major',
    label: 'E-Shape Major',
    quality: 'maj',
    anchorStringIndex: 0,
    anchorStringName: 'G',
    baseFrets: Array.of(1, 3, 4, 3) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 2, 4, 3) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 3,
  },
  {
    id: 'bbm-minor',
    label: 'Am-Shape Minor',
    quality: 'm',
    anchorStringIndex: 3,
    anchorStringName: 'A',
    baseFrets: Array.of(3, 1, 1, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(3, 1, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 1,
    barreTo: 3,
  },
  {
    id: 'em-shape-minor',
    label: 'Em-Shape Minor',
    quality: 'm',
    anchorStringIndex: 0,
    anchorStringName: 'G',
    baseFrets: Array.of(1, 3, 4, 2) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 3, 4, 2) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 3,
  },
  {
    id: 'b7-dom',
    label: 'A7-Shape Dom7',
    quality: '7',
    anchorStringIndex: 3,
    anchorStringName: 'A',
    baseFrets: Array.of(1, 2, 1, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 2, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 3,
  },
  {
    id: 'e7-shape-dom',
    label: 'E7-Shape Dom7',
    quality: '7',
    anchorStringIndex: 0,
    anchorStringName: 'G',
    baseFrets: Array.of(1, 3, 2, 3) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 3, 2, 4) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 3,
  },
  {
    id: 'cm7-full',
    label: 'Full Barre m7',
    quality: 'm7',
    anchorStringIndex: 3,
    anchorStringName: 'A',
    baseFrets: Array.of(3, 3, 3, 3) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 1, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 3,
  },
  {
    id: 'em7-shape-m7',
    label: 'Em7-Shape m7',
    quality: 'm7',
    anchorStringIndex: 0,
    anchorStringName: 'G',
    baseFrets: Array.of(1, 3, 2, 2) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 4, 2, 3) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 3,
  },
);

export interface BarreChordMatch {
  shapeIndex: number;
  preset: MovableBarrePreset;
  fretShift: number;
  barreFret: number;
  anchorFret: number;
  symbol: string;
  voicing: ChordVoicing;
}

/**
 * Преобразует номер MIDI-ноты в читаемое обозначение тоники с предпочтением бемолей для Bb, Eb, Ab.
 */
function formatBarreRootPitchClass(midi: number, preferredRoot?: string): string {
  if (preferredRoot) {
    return preferredRoot;
  }
  const sharpName = Note.pitchClass(Note.fromMidiSharps(midi));
  const flatMap: Record<string, string> = {
    'A#': 'Bb',
    'D#': 'Eb',
    'G#': 'Ab',
  };
  return flatMap[sharpName] ?? sharpName;
}

/**
 * Строит экземпляр баррэ-аккорда при сдвиге базовой формы на fretShift ладов.
 */
export function buildBarreInstance(
  preset: MovableBarrePreset,
  fretShift: number,
  tuningStrings: readonly [string, string, string, string],
  preferredRoot?: string,
): { symbol: string; barreFret: number; anchorFret: number; voicing: ChordVoicing } {
  const shiftedFrets = preset.baseFrets.map((f) => f + fretShift) as unknown as readonly [
    number,
    number,
    number,
    number,
  ];
  const anchorFret = shiftedFrets[preset.anchorStringIndex] ?? 0;
  const openAnchor = tuningStrings[preset.anchorStringIndex] ?? 'A4';
  const rootMidi = (Note.midi(openAnchor) ?? 69) + anchorFret;
  const rootPitchClass = formatBarreRootPitchClass(rootMidi, preferredRoot);
  const suffix = preset.quality === 'maj' ? '' : preset.quality;
  const minFret = Math.min(...shiftedFrets);
  const maxFret = Math.max(...shiftedFrets);

  return {
    symbol: `${rootPitchClass}${suffix}`,
    barreFret: minFret,
    anchorFret,
    voicing: {
      frets: shiftedFrets,
      fingers: preset.fingers,
      baseFret: maxFret <= 4 ? 1 : minFret,
      barreFret: minFret,
      barreFromString: preset.barreFrom,
      barreToString: preset.barreTo,
      score: 95,
    },
  };
}

/**
 * Находит все позиции подвижных форм баррэ (сдвиг 0..11, включая открытый/1-й лад) для выбранной тоники и типа аккорда.
 */
export function findBarrePositionsForChord(
  root: string,
  quality: MovableBarrePreset['quality'],
  tuningStrings: readonly [string, string, string, string],
  maxShift = 11,
): BarreChordMatch[] {
  const targetChroma = Note.chroma(root);
  if (targetChroma === undefined) {
    return [];
  }

  const results: BarreChordMatch[] = [];
  MOVABLE_BARRE_SHAPES.forEach((preset, shapeIndex) => {
    if (preset.quality !== quality) return;
    const openAnchor = tuningStrings[preset.anchorStringIndex] ?? 'A4';
    const baseAnchorFret = preset.baseFrets[preset.anchorStringIndex] ?? 0;

    for (let shift = 0; shift <= maxShift; shift += 1) {
      const anchorFret = baseAnchorFret + shift;
      if (getChromaAtFret(openAnchor, anchorFret) !== targetChroma) {
        continue;
      }
      const instance = buildBarreInstance(preset, shift, tuningStrings, root);
      results.push({
        shapeIndex,
        preset,
        fretShift: shift,
        barreFret: instance.barreFret,
        anchorFret: instance.anchorFret,
        symbol: `${root}${quality === 'maj' ? '' : quality}`,
        voicing: instance.voicing,
      });
    }
  });

  return results.sort((a, b) => {
    if (a.barreFret !== b.barreFret) {
      return a.barreFret - b.barreFret;
    }
    return a.shapeIndex - b.shapeIndex;
  });
}
