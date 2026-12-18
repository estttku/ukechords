import type { ChordVoicing } from '../types/music';

export interface HardcodedChartChord {
  chord: string;
  frets: readonly [number, number, number, number];
}

/**
 * Список аккордов «Базовый минимум» с жёстко заданными аппликатурами.
 */
export const BASIC_MINIMUM_CHART_CHORDS: readonly HardcodedChartChord[] = Array.of(
  {
    chord: 'C',
    frets: Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'G',
    frets: Array.of(0, 2, 3, 2) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Am',
    frets: Array.of(2, 0, 0, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'F',
    frets: Array.of(2, 0, 1, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'D',
    frets: Array.of(2, 2, 2, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Em',
    frets: Array.of(0, 4, 3, 2) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Dm',
    frets: Array.of(2, 2, 1, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'A',
    frets: Array.of(2, 1, 0, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'G7',
    frets: Array.of(0, 2, 1, 2) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'C7',
    frets: Array.of(0, 0, 0, 1) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'E7',
    frets: Array.of(1, 2, 0, 2) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'A7',
    frets: Array.of(0, 1, 0, 0) as unknown as readonly [number, number, number, number],
  },
);

/**
 * Список «Основные» (все 12 тоник для мажора, минора и доминантсептаккордов) с заданными аппликатурами.
 */
export const CORE_TWENTY_FIVE_CHART_CHORDS: readonly HardcodedChartChord[] = Array.of(
  {
    chord: 'C',
    frets: Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Db',
    frets: Array.of(1, 1, 1, 4) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'D',
    frets: Array.of(2, 2, 2, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Eb',
    frets: Array.of(0, 3, 3, 1) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'E',
    frets: Array.of(4, 4, 4, 2) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'F',
    frets: Array.of(2, 0, 1, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'F#',
    frets: Array.of(3, 1, 2, 1) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'G',
    frets: Array.of(0, 2, 3, 2) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Ab',
    frets: Array.of(5, 3, 4, 3) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'A',
    frets: Array.of(2, 1, 0, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Bb',
    frets: Array.of(3, 2, 1, 1) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'B',
    frets: Array.of(4, 3, 2, 2) as unknown as readonly [number, number, number, number],
  },

  {
    chord: 'Cm',
    frets: Array.of(0, 3, 3, 3) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'C#m',
    frets: Array.of(1, 4, 4, 4) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Dm',
    frets: Array.of(2, 2, 1, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Ebm',
    frets: Array.of(3, 3, 2, 1) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Em',
    frets: Array.of(0, 4, 3, 2) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Fm',
    frets: Array.of(1, 0, 1, 3) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'F#m',
    frets: Array.of(2, 1, 2, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Gm',
    frets: Array.of(0, 2, 3, 1) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'G#m',
    frets: Array.of(4, 3, 4, 2) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Am',
    frets: Array.of(2, 0, 0, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Bbm',
    frets: Array.of(3, 1, 1, 1) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Bm',
    frets: Array.of(4, 2, 2, 2) as unknown as readonly [number, number, number, number],
  },

  {
    chord: 'C7',
    frets: Array.of(0, 0, 0, 1) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Db7',
    frets: Array.of(1, 1, 1, 2) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'D7',
    frets: Array.of(2, 2, 2, 3) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Eb7',
    frets: Array.of(3, 3, 3, 4) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'E7',
    frets: Array.of(1, 2, 0, 2) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'F7',
    frets: Array.of(2, 3, 1, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'F#7',
    frets: Array.of(3, 4, 2, 1) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'G7',
    frets: Array.of(0, 2, 1, 2) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Ab7',
    frets: Array.of(1, 3, 2, 3) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'A7',
    frets: Array.of(0, 1, 0, 0) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'Bb7',
    frets: Array.of(1, 2, 1, 1) as unknown as readonly [number, number, number, number],
  },
  {
    chord: 'B7',
    frets: Array.of(2, 3, 2, 2) as unknown as readonly [number, number, number, number],
  },
);

/**
 * Расширенный список аккордов с самыми простыми открытыми и базовыми позициями.
 */
export const EASY_VOICINGS_CHART_CHORDS: readonly string[] = Array.of(
  'C',
  'Cm',
  'C7',
  'Cmaj7',
  'C6',
  'Cadd9',
  'Csus4',
  'C5',
  'D',
  'Dm',
  'D7',
  'Dm7',
  'Dsus2',
  'D6',
  'E',
  'Em',
  'E7',
  'Em7',
  'F',
  'Fm',
  'F7',
  'Fmaj7',
  'Fadd9',
  'G',
  'Gm',
  'G7',
  'Gm7',
  'G6',
  'Gsus4',
  'A',
  'Am',
  'A7',
  'Am7',
  'A6',
  'Asus4',
  'Bb',
  'Bbm',
  'B7',
  'Bm',
  'Bm7b5',
);

/**
 * Преобразует жёсткий массив ладов в полноценную структуру ChordVoicing для отрисовки диаграммы.
 */
export function buildVoicingFromFrets(
  frets: readonly [number, number, number, number],
): ChordVoicing {
  const pressed = frets.filter((f) => f > 0);
  const minFret = pressed.length > 0 ? Math.min(...pressed) : 0;
  const maxFret = pressed.length > 0 ? Math.max(...pressed) : 0;
  const baseFret = maxFret <= 4 ? 1 : minFret;

  const atMinIndices: number[] = [];
  frets.forEach((f, idx) => {
    if (f === minFret && minFret > 0) {
      atMinIndices.push(idx);
    }
  });

  const hasOpen = frets.some((f) => f === 0);
  const isBarre = atMinIndices.length >= 2 && !hasOpen;
  const barreFret = isBarre ? minFret : null;
  const barreFromString = isBarre ? (atMinIndices.at(0) ?? null) : null;
  const barreToString = isBarre ? (atMinIndices.at(-1) ?? null) : null;

  const fingerList = Array.of(0, 0, 0, 0);
  let nextFinger = isBarre ? 2 : 1;
  const sorted = frets
    .map((fret, stringIdx) => ({ fret, stringIdx }))
    .filter((x) => x.fret > 0)
    .sort((a, b) => (a.fret !== b.fret ? a.fret - b.fret : a.stringIdx - b.stringIdx));

  for (const pos of sorted) {
    if (isBarre && pos.fret === minFret) {
      fingerList[pos.stringIdx] = 1;
    } else {
      fingerList[pos.stringIdx] = Math.min(4, nextFinger);
      nextFinger += 1;
    }
  }

  return {
    frets,
    fingers: fingerList as unknown as readonly [number, number, number, number],
    baseFret,
    barreFret,
    barreFromString,
    barreToString,
    score: 100,
  };
}
