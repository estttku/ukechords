import type { PickStep } from '../types/music';

export interface FingerpickingPattern {
  id: string;
  name: string;
  /**
   * Последовательность шагов: 0..3 — щипок струны (0=G, 1=C, 2=E, 3=A), массив — одновременный щипок, или действие боя.
   */
  stringSequence: readonly PickStep[];
}

/**
 * Каталог из 19 реалистичных рисунков перебора для укулеле (арпеджио, щипки Pinch, перекаты ⇣ и комбо).
 */
export const FINGERPICKING_PATTERNS: readonly FingerpickingPattern[] = Array.of(
  {
    id: 'pick-forward',
    name: 'Forward Roll (4 - 3 - 2 - 1 - 4 - 3 - 2 - 1)',
    stringSequence: Array.of(0, 1, 2, 3, 0, 1, 2, 3),
  },
  {
    id: 'pick-backward',
    name: 'Backward Roll (1 - 2 - 3 - 4 - 1 - 2 - 3 - 4)',
    stringSequence: Array.of(3, 2, 1, 0, 3, 2, 1, 0),
  },
  {
    id: 'pick-travis',
    name: 'Travis Pinch Picking ([4+1] - 3 - 2 - 1 - 4 - 2 - 3 - 1)',
    stringSequence: Array.of<PickStep>(Array.of(0, 3), 1, 2, 3, 0, 2, 1, 3),
  },
  {
    id: 'pick-alt-bass',
    name: 'Alternating Bass Pinch ([3+1] - 2 - [4+2] - 1 - 3 - 2 - 4 - 1)',
    stringSequence: Array.of<PickStep>(Array.of(1, 3), 2, Array.of(0, 2), 3, 1, 2, 0, 3),
  },
  {
    id: 'pick-wave',
    name: 'Arpeggio Wave (4 - 3 - 2 - 1 - 2 - 3 - 2 - 1)',
    stringSequence: Array.of(0, 1, 2, 3, 2, 1, 2, 3),
  },
  {
    id: 'pick-pima-classic',
    name: 'Classical P-I-M-A ([3+1] - 2 - 1 - 4 - [3+2] - 1 - 2 - 1)',
    stringSequence: Array.of<PickStep>(Array.of(1, 3), 2, 3, 0, Array.of(1, 2), 3, 2, 3),
  },
  {
    id: 'pick-folk-bounce',
    name: 'Folk Pinch & Roll ([3+1] - 2 - 4 - 1 - [3+2] - 1 - 4 - 2)',
    stringSequence: Array.of<PickStep>(Array.of(1, 3), 2, 0, 3, Array.of(1, 2), 3, 0, 2),
  },
  {
    id: 'pick-ballad-8',
    name: 'Ballad Arpeggio (3 - 4 - [2+1] - 4 - 3 - 4 - [2+1] - 4)',
    stringSequence: Array.of<PickStep>(1, 0, Array.of(2, 3), 0, 1, 0, Array.of(2, 3), 0),
  },
  {
    id: 'pick-waltz-3',
    name: 'Waltz Pinch 3/4 (3 - [2+1] - [2+1] - 4 - [2+1] - [2+1])',
    stringSequence: Array.of<PickStep>(
      1,
      Array.of(2, 3),
      Array.of(2, 3),
      0,
      Array.of(2, 3),
      Array.of(2, 3),
    ),
  },
  {
    id: 'pick-compound-6-8',
    name: '6/8 Romance Pinch ([3+1] - 2 - 1 - [4+2] - 1 - 2)',
    stringSequence: Array.of<PickStep>(Array.of(1, 3), 2, 3, Array.of(0, 2), 3, 2),
  },
  {
    id: 'pinch-classical-triad',
    name: 'Trio Chord Pinch ([3+2+1] - 4 - [3+2+1] - 4 -)',
    stringSequence: Array.of<PickStep>(
      Array.of(1, 2, 3),
      0,
      Array.of(1, 2, 3),
      0,
      Array.of(1, 2, 3),
      0,
      Array.of(2, 3),
      0,
    ),
  },
  {
    id: 'combo-spanish-rasgueado-pinch',
    name: 'Combo: Spanish Rasgueado & Pinch (⇶ - [3+1] - 2 - 1 - ✕ -)',
    stringSequence: Array.of<PickStep>(
      'rasgueado',
      'rest',
      Array.of(1, 3),
      2,
      3,
      'mute',
      Array.of(1, 3),
      2,
    ),
  },
  {
    id: 'combo-hawaiian-roll-pinch',
    name: 'Combo: Hawaiian Roll & Pinch (⤸ - [3+1] - 2 - 1 - [4+2] - 1 -)',
    stringSequence: Array.of<PickStep>(
      'roll',
      'rest',
      Array.of(1, 3),
      2,
      3,
      Array.of(0, 2),
      3,
      'rest',
    ),
  },
  {
    id: 'combo-jazz-chord-melody',
    name: 'Combo: Jazz Chord-Melody (⤸ - [3+2+1] - 4 - ✕ - [3+1] - 2 -)',
    stringSequence: Array.of<PickStep>(
      'roll',
      'rest',
      Array.of(1, 2, 3),
      0,
      'mute',
      Array.of(1, 3),
      2,
      'rest',
    ),
  },
  {
    id: 'combo-pluck-strum-chuck',
    name: 'Combo: Pluck-Chuck-Up (3 - 2 - X - U - [4+1] - 2 - X - U)',
    stringSequence: Array.of<PickStep>(1, 2, 'chuck', 'up', Array.of(0, 3), 2, 'chuck', 'up'),
  },
  {
    id: 'combo-travis-slap',
    name: 'Combo: Travis + Chuck ([4+1] - 2 - X - 1 - 3 - 2 - X - 1)',
    stringSequence: Array.of<PickStep>(Array.of(0, 3), 2, 'chuck', 3, 1, 2, 'chuck', 3),
  },
  {
    id: 'combo-folk-brush',
    name: 'Combo: Pinch & Brush ([3+1] - 2 - D - U - [4+2] - 1 - D - U)',
    stringSequence: Array.of<PickStep>(
      Array.of(1, 3),
      2,
      'down',
      'up',
      Array.of(0, 2),
      3,
      'down',
      'up',
    ),
  },
  {
    id: 'combo-funk-pluck-rake',
    name: 'Combo: Funk Pinch & Rake ([3+1] - ✕ - U - ● - [4+2] - ✕ - U -)',
    stringSequence: Array.of<PickStep>(
      Array.of(1, 3),
      'mute',
      'up',
      'thump',
      Array.of(0, 2),
      'mute',
      'up',
      'rest',
    ),
  },
  {
    id: 'combo-bossa-hybrid',
    name: 'Combo: Bossa Pinch & Thump ([4+2+1] - - - 3 - ● - [4+2+1] - 3 -)',
    stringSequence: Array.of<PickStep>(
      Array.of(0, 2, 3),
      'rest',
      1,
      'thump',
      Array.of(0, 2, 3),
      'rest',
      1,
      'chuck',
    ),
  },
  {
    id: 'combo-percussive-groove',
    name: 'Combo: Thump & Pinch Groove (● - [3+2+1] - X - U - ● - [3+2+1] - X - U)',
    stringSequence: Array.of<PickStep>(
      'thump',
      Array.of(1, 2, 3),
      'chuck',
      'up',
      'thump',
      Array.of(1, 2, 3),
      'chuck',
      'up',
    ),
  },
);
