export interface LocalizedEarQuestion {
  difficulty: 1 | 2 | 3;
  promptRu: string;
  promptEn: string;
  midiNotes: number[];
  optionsRu: string[];
  optionsEn: string[];
  correctIndex: number;
}

export const INTERVAL_CHORD_POOL: readonly LocalizedEarQuestion[] = Array.of(
  // Уровень 1: 2 ноты (базовые интервалы)
  {
    difficulty: 1,
    promptRu: 'Определите интервал между двумя нотами:',
    promptEn: 'Identify the interval between the two notes:',
    midiNotes: Array.of(60, 63),
    optionsRu: Array.of(
      'Малая терция (3m)',
      'Большая терция (3M)',
      'Чистая кварта (4P)',
      'Чистая квинта (5P)',
    ),
    optionsEn: Array.of('Minor 3rd (3m)', 'Major 3rd (3M)', 'Perfect 4th (4P)', 'Perfect 5th (5P)'),
    correctIndex: 0,
  },
  {
    difficulty: 1,
    promptRu: 'Определите интервал между двумя нотами:',
    promptEn: 'Identify the interval between the two notes:',
    midiNotes: Array.of(60, 64),
    optionsRu: Array.of(
      'Малая терция (3m)',
      'Большая терция (3M)',
      'Чистая квинта (5P)',
      'Октава (8P)',
    ),
    optionsEn: Array.of('Minor 3rd (3m)', 'Major 3rd (3M)', 'Perfect 5th (5P)', 'Octave (8P)'),
    correctIndex: 1,
  },
  {
    difficulty: 1,
    promptRu: 'Определите интервал между двумя нотами:',
    promptEn: 'Identify the interval between the two notes:',
    midiNotes: Array.of(60, 65),
    optionsRu: Array.of(
      'Большая секунда (2M)',
      'Большая терция (3M)',
      'Чистая кварта (4P)',
      'Чистая квинта (5P)',
    ),
    optionsEn: Array.of('Major 2nd (2M)', 'Major 3rd (3M)', 'Perfect 4th (4P)', 'Perfect 5th (5P)'),
    correctIndex: 2,
  },
  {
    difficulty: 1,
    promptRu: 'Определите интервал между двумя нотами:',
    promptEn: 'Identify the interval between the two notes:',
    midiNotes: Array.of(60, 67),
    optionsRu: Array.of(
      'Большая терция (3M)',
      'Чистая кварта (4P)',
      'Чистая квинта (5P)',
      'Октава (8P)',
    ),
    optionsEn: Array.of('Major 3rd (3M)', 'Perfect 4th (4P)', 'Perfect 5th (5P)', 'Octave (8P)'),
    correctIndex: 2,
  },
  {
    difficulty: 1,
    promptRu: 'Определите интервал между двумя нотами:',
    promptEn: 'Identify the interval between the two notes:',
    midiNotes: Array.of(60, 72),
    optionsRu: Array.of(
      'Чистая квинта (5P)',
      'Большая секста (6M)',
      'Малая септима (7m)',
      'Чистая октава (8P)',
    ),
    optionsEn: Array.of(
      'Perfect 5th (5P)',
      'Major 6th (6M)',
      'Minor 7th (7m)',
      'Perfect Octave (8P)',
    ),
    correctIndex: 3,
  },

  // Уровень 2: 3 ноты (трезвучия) и базовые септаккорды
  {
    difficulty: 2,
    promptRu: 'Определите тип трезвучия из трёх нот:',
    promptEn: 'Identify the triad quality (3 notes):',
    midiNotes: Array.of(60, 64, 67),
    optionsRu: Array.of(
      'Мажорное (C)',
      'Минорное (Cm)',
      'Уменьшённое (Cdim)',
      'Увеличенное (Caug)',
    ),
    optionsEn: Array.of('Major (C)', 'Minor (Cm)', 'Diminished (Cdim)', 'Augmented (Caug)'),
    correctIndex: 0,
  },
  {
    difficulty: 2,
    promptRu: 'Определите тип трезвучия из трёх нот:',
    promptEn: 'Identify the triad quality (3 notes):',
    midiNotes: Array.of(60, 63, 67),
    optionsRu: Array.of(
      'Мажорное (C)',
      'Минорное (Cm)',
      'Задержанное (Csus4)',
      'Увеличенное (Caug)',
    ),
    optionsEn: Array.of('Major (C)', 'Minor (Cm)', 'Suspended (Csus4)', 'Augmented (Caug)'),
    correctIndex: 1,
  },
  {
    difficulty: 2,
    promptRu: 'Определите тип трезвучия из трёх нот:',
    promptEn: 'Identify the triad quality (3 notes):',
    midiNotes: Array.of(60, 63, 66),
    optionsRu: Array.of(
      'Минорное (Cm)',
      'Уменьшённое (Cdim)',
      'Увеличенное (Caug)',
      'Задержанное (Csus2)',
    ),
    optionsEn: Array.of('Minor (Cm)', 'Diminished (Cdim)', 'Augmented (Caug)', 'Suspended (Csus2)'),
    correctIndex: 1,
  },
  {
    difficulty: 2,
    promptRu: 'Определите тип септаккорда на слух:',
    promptEn: 'Identify the seventh chord type by ear:',
    midiNotes: Array.of(60, 64, 67, 70),
    optionsRu: Array.of(
      'Большой мажорный (Cmaj7)',
      'Доминантсептаккорд (C7)',
      'Малый минорный (Cm7)',
      'Полууменьшённый (Cm7b5)',
    ),
    optionsEn: Array.of(
      'Major 7th (Cmaj7)',
      'Dominant 7th (C7)',
      'Minor 7th (Cm7)',
      'Half-diminished (Cm7b5)',
    ),
    correctIndex: 1,
  },
  {
    difficulty: 2,
    promptRu: 'Определите тип септаккорда на слух:',
    promptEn: 'Identify the seventh chord type by ear:',
    midiNotes: Array.of(60, 64, 67, 71),
    optionsRu: Array.of(
      'Большой мажорный (Cmaj7)',
      'Доминантсептаккорд (C7)',
      'Малый минорный (Cm7)',
      'Уменьшённый (Cdim7)',
    ),
    optionsEn: Array.of(
      'Major 7th (Cmaj7)',
      'Dominant 7th (C7)',
      'Minor 7th (Cm7)',
      'Diminished 7th (Cdim7)',
    ),
    correctIndex: 0,
  },

  // Уровень 3: сложные интервалы, тритоны, нонаккорды и альтерации
  {
    difficulty: 3,
    promptRu: 'Определите напряжённый интервал:',
    promptEn: 'Identify the tense interval:',
    midiNotes: Array.of(60, 66),
    optionsRu: Array.of(
      'Чистая кварта (4P)',
      'Тритон (4A / 5d)',
      'Чистая квинта (5P)',
      'Малая секста (6m)',
    ),
    optionsEn: Array.of(
      'Perfect 4th (4P)',
      'Tritone (4A / 5d)',
      'Perfect 5th (5P)',
      'Minor 6th (6m)',
    ),
    correctIndex: 1,
  },
  {
    difficulty: 3,
    promptRu: 'Определите широкий или составной интервал:',
    promptEn: 'Identify the wide or compound interval:',
    midiNotes: Array.of(60, 74),
    optionsRu: Array.of(
      'Малая септима (7m)',
      'Большая септима (7M)',
      'Чистая октава (8P)',
      'Большая нона (9M)',
    ),
    optionsEn: Array.of(
      'Minor 7th (7m)',
      'Major 7th (7M)',
      'Perfect Octave (8P)',
      'Major 9th (9M)',
    ),
    correctIndex: 3,
  },
  {
    difficulty: 3,
    promptRu: 'Определите сложный джазовый септаккорд:',
    promptEn: 'Identify the complex jazz seventh chord:',
    midiNotes: Array.of(60, 63, 66, 70),
    optionsRu: Array.of(
      'Малый минорный (Cm7)',
      'Полууменьшённый (Cm7b5)',
      'Уменьшённый (Cdim7)',
      'Минорный большой (Cm(maj7))',
    ),
    optionsEn: Array.of(
      'Minor 7th (Cm7)',
      'Half-diminished (Cm7b5)',
      'Diminished 7th (Cdim7)',
      'Minor-major 7th (Cm(maj7))',
    ),
    correctIndex: 1,
  },
  {
    difficulty: 3,
    promptRu: 'Определите сложный джазовый септаккорд:',
    promptEn: 'Identify the complex jazz seventh chord:',
    midiNotes: Array.of(60, 63, 66, 69),
    optionsRu: Array.of(
      'Полууменьшённый (Cm7b5)',
      'Уменьшённый септаккорд (Cdim7)',
      'Доминантсептаккорд (C7)',
      'Малый минорный (Cm7)',
    ),
    optionsEn: Array.of(
      'Half-diminished (Cm7b5)',
      'Diminished 7th (Cdim7)',
      'Dominant 7th (C7)',
      'Minor 7th (Cm7)',
    ),
    correctIndex: 1,
  },
  {
    difficulty: 3,
    promptRu: 'Определите окраску нонаккорда:',
    promptEn: 'Identify the ninth chord color:',
    midiNotes: Array.of(60, 64, 67, 71, 74),
    optionsRu: Array.of(
      'Доминантовый нонаккорд (C9)',
      'Большой мажорный нонаккорд (Cmaj9)',
      'Минорный нонаккорд (Cm9)',
      'Добавленная 9-я (Cadd9)',
    ),
    optionsEn: Array.of(
      'Dominant 9th (C9)',
      'Major 9th (Cmaj9)',
      'Minor 9th (Cm9)',
      'Added 9th (Cadd9)',
    ),
    correctIndex: 1,
  },
);
