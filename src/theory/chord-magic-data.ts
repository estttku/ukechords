import { Note } from '@tonaljs/tonal';
import type { ChordVoicing } from '../types/music';
import { getNoteAtFret } from './fretboard-math';

export interface MagicPatternDefinition {
  id: string;
  anchorStringIndex: 0 | 1 | 2 | 3;
  anchorStringName: 'G' | 'C' | 'E' | 'A';
  quality: 'maj' | 'm' | '7' | 'dim';
  label: string;
  relativeFrets: readonly [number, number, number, number];
  fingers: readonly [number, number, number, number];
  barreFrom: number | null;
  barreTo: number | null;
}

/**
 * 4 ключевых подвижных паттерна аккордов с привязкой тоники к конкретной струне (система Chord Magic).
 */
export const CHORD_MAGIC_PATTERNS: readonly MagicPatternDefinition[] = Array.of(
  {
    id: 'g-maj',
    anchorStringIndex: 0,
    anchorStringName: 'G',
    quality: 'maj',
    label: 'G-String Major (F/G shape: 2-0-1-0)',
    relativeFrets: Array.of(2, 0, 1, 0) as unknown as readonly [number, number, number, number],
    fingers: Array.of(2, 1, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 1,
    barreTo: 3,
  },
  {
    id: 'c-maj',
    anchorStringIndex: 1,
    anchorStringName: 'C',
    quality: 'maj',
    label: 'C-String Major (C/D shape: 0-0-0-3)',
    relativeFrets: Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 1, 1, 4) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 2,
  },
  {
    id: 'e-maj',
    anchorStringIndex: 2,
    anchorStringName: 'E',
    quality: 'maj',
    label: 'E-String Major (Bb shape: 3-2-1-1)',
    relativeFrets: Array.of(3, 2, 1, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(3, 2, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 2,
    barreTo: 3,
  },
  {
    id: 'a-maj',
    anchorStringIndex: 3,
    anchorStringName: 'A',
    quality: 'maj',
    label: 'A-String Major (Bb/C shape: 3-2-1-1)',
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
    label: 'G-String Minor (Am/Bm shape: 2-0-0-0)',
    relativeFrets: Array.of(2, 0, 0, 0) as unknown as readonly [number, number, number, number],
    fingers: Array.of(2, 1, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 1,
    barreTo: 3,
  },
  {
    id: 'e-m',
    anchorStringIndex: 2,
    anchorStringName: 'E',
    quality: 'm',
    label: 'E-String Minor (Em/Fm shape: 0-4-3-2)',
    relativeFrets: Array.of(0, 3, 2, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 4, 3, 2) as unknown as readonly [number, number, number, number],
    barreFrom: null,
    barreTo: null,
  },
  {
    id: 'c-7',
    anchorStringIndex: 1,
    anchorStringName: 'C',
    quality: '7',
    label: 'C-String 7th (C7/D7 shape: 0-0-0-1)',
    relativeFrets: Array.of(0, 0, 0, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 1, 1, 2) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 2,
  },
  {
    id: 'dim-all',
    anchorStringIndex: 0,
    anchorStringName: 'G',
    quality: 'dim',
    label: 'Symmetrical Diminished (2-3-2-3, shifts every 3 frets)',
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
  const hasBarre = shiftFrets > 0 && pattern.barreFrom !== null && pattern.barreTo !== null;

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
