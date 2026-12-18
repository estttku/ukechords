import { Note } from '@tonaljs/tonal';
import type { ChordVoicing } from '../types/music';
import { getNoteAtFret } from './fretboard-math';

export interface MagicPatternDefinition {
  id: string;
  anchorStringIndex: 0 | 1 | 2 | 3;
  anchorStringName: 'G' | 'C' | 'E' | 'A';
  quality: 'maj' | 'm' | '7' | 'dim7';
  label: string;
  relativeFrets: readonly [number, number, number, number];
  fingers: readonly [number, number, number, number];
  barreFrom: number | null;
  barreTo: number | null;
}

/**
 * Подвижные базовые формы аккордов с привязкой тоники к опорной струне (Chord Magic).
 */
export const CHORD_MAGIC_PATTERNS: readonly MagicPatternDefinition[] = Array.of(
  {
    id: 'g-maj',
    anchorStringIndex: 2,
    anchorStringName: 'E',
    quality: 'maj',
    label: 'F/G shape',
    relativeFrets: Array.of(2, 0, 1, 0) as unknown as readonly [number, number, number, number],
    fingers: Array.of(2, 0, 1, 0) as unknown as readonly [number, number, number, number],
    barreFrom: null,
    barreTo: null,
  },
  {
    id: 'c-maj',
    anchorStringIndex: 1,
    anchorStringName: 'C',
    quality: 'maj',
    label: 'C shape',
    relativeFrets: Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 1, 1, 4) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 2,
  },
  {
    id: 'd-maj',
    anchorStringIndex: 1,
    anchorStringName: 'C',
    quality: 'maj',
    label: 'D shape',
    relativeFrets: Array.of(2, 2, 2, 0) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 2, 3, 0) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 2,
  },
  {
    id: 'e-maj',
    anchorStringIndex: 2,
    anchorStringName: 'E',
    quality: 'maj',
    label: 'G shape',
    relativeFrets: Array.of(0, 2, 3, 2) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 2, 4, 3) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 0,
  },
  {
    id: 'a-maj',
    anchorStringIndex: 3,
    anchorStringName: 'A',
    quality: 'maj',
    label: 'Bb shape',
    relativeFrets: Array.of(3, 2, 1, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(3, 2, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 2,
    barreTo: 3,
  },
  {
    id: 'g-m',
    anchorStringIndex: 0,
    anchorStringName: 'G',
    quality: 'm',
    label: 'Am/Bm shape',
    relativeFrets: Array.of(2, 0, 0, 0) as unknown as readonly [number, number, number, number],
    fingers: Array.of(2, 1, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 1,
    barreTo: 3,
  },
  {
    id: 'e-m',
    anchorStringIndex: 1,
    anchorStringName: 'C',
    quality: 'm',
    label: 'Em/Fm shape',
    relativeFrets: Array.of(0, 4, 3, 2) as unknown as readonly [number, number, number, number],
    fingers: Array.of(0, 3, 2, 1) as unknown as readonly [number, number, number, number],
    barreFrom: null,
    barreTo: null,
  },
  {
    id: 'c-7',
    anchorStringIndex: 1,
    anchorStringName: 'C',
    quality: '7',
    label: 'C7/D7 shape',
    relativeFrets: Array.of(0, 0, 0, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 1, 1, 2) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 2,
  },
  {
    id: 'dim-all',
    anchorStringIndex: 0,
    anchorStringName: 'G',
    quality: 'dim7',
    label: 'dim7 shape (×3)',
    relativeFrets: Array.of(0, 1, 0, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 3, 2, 4) as unknown as readonly [number, number, number, number],
    barreFrom: null,
    barreTo: null,
  },
);

/**
 * Вычисляет аппликатуру и название аккорда при сдвиге базового паттерна Chord Magic на shiftFrets ладов.
 */
export function buildMagicChordInstance(
  pattern: MagicPatternDefinition,
  shiftFrets: number,
  tuningStrings: readonly [string, string, string, string],
): { symbol: string; anchorFret: number; voicing: ChordVoicing } {
  const frets = pattern.relativeFrets.map((f) => f + shiftFrets) as unknown as readonly [
    number,
    number,
    number,
    number,
  ];
  const anchorFret = frets[pattern.anchorStringIndex] ?? 0;
  const openAnchorNote = tuningStrings[pattern.anchorStringIndex] ?? 'G4';
  const rootPitchClass = Note.pitchClass(getNoteAtFret(openAnchorNote, anchorFret, false));
  const suffix = pattern.quality === 'maj' ? '' : pattern.quality;

  const minFret = Math.min(...frets);
  const maxFret = Math.max(...frets);
  const hasBarre =
    shiftFrets > 0 &&
    pattern.barreFrom !== null &&
    pattern.barreTo !== null &&
    pattern.barreFrom !== pattern.barreTo;

  return {
    symbol: `${rootPitchClass}${suffix}`,
    anchorFret,
    voicing: {
      frets,
      fingers: pattern.fingers,
      baseFret: maxFret <= 4 ? 1 : Math.max(1, minFret),
      barreFret: hasBarre ? minFret : null,
      barreFromString: hasBarre ? pattern.barreFrom : null,
      barreToString: hasBarre ? pattern.barreTo : null,
      score: 95,
    },
  };
}
