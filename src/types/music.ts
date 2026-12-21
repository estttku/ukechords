/**
 * Идентификаторы доступных вкладок (модулей) приложения.
 */
export type ModuleTab =
  | 'dashboard'
  | 'analyzer'
  | 'chords'
  | 'namer'
  | 'scales'
  | 'keys'
  | 'tuner'
  | 'jam'
  | 'viewer'
  | 'trainer';

/**
 * Идентификаторы стандартных и сохранённых пользовательских строев укулеле.
 */
export type TuningId = 'high-g' | 'low-g' | 'baritone' | 'd-tuning' | 'custom' | `custom:${string}`;

/**
 * Пользовательский именованный строй укулеле.
 */
export interface CustomTuningItem {
  id: string;
  name: string;
  strings: readonly [string, string, string, string];
}

/**
 * Описание строя укулеле (4 струны от 4-й к 1-й в режиме правши).
 */
export interface UkuleleTuning {
  id: TuningId;
  name: string;
  notes: readonly [string, string, string, string];
}

/**
 * Аппликатура аккорда на 4 струнах (-1 означает заглушенную струну X, 0 — открытую O).
 */
export interface ChordVoicing {
  frets: readonly [number, number, number, number];
  fingers: readonly [number, number, number, number];
  baseFret: number;
  barreFret: number | null;
  barreFromString: number | null;
  barreToString: number | null;
  score: number;
}

/**
 * Гармоническая функция аккорда в тональности.
 */
export type HarmonicFunction = 'T' | 'S' | 'D' | 'SD' | 'Borrow' | 'Unknown';

/**
 * Результат анализа одного аккорда внутри прогрессии.
 */
export interface AnalyzedChordItem {
  originalInput: string;
  normalizedSymbol: string;
  wasRespelled: boolean;
  respellReasonKey: string | null;
  romanNumeral: string;
  harmonicFunction: HarmonicFunction;
  notes: string[];
  soloScales: string[];
  commonNotesWithNext: string[];
  selectedVoicing: ChordVoicing | null;
  allVoicings: ChordVoicing[];
}

/**
 * Полный результат контекстного анализа аккордовой последовательности.
 */
export interface ProgressionAnalysisResult {
  detectedKey: string;
  keyConfidence: number;
  chords: AnalyzedChordItem[];
  timestamp: number;
}

/**
 * Компактная запись истории разборов без аппликатур и промежуточных расчётов.
 */
export interface AnalysisHistoryItem {
  progression: string;
  detectedKey: string;
  timestamp: number;
}

/**
 * Сохраняемая в IndexedDB партитура в формате ChordPro или обычного текста.
 */
export interface LocalSheetItem {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
  lastOpenedAt: number;
  isStarred: boolean;
  playMode?: 'strum' | 'pick';
  strumPatternId?: string;
  pickPatternId?: string;
  /**
   * Выбранные пользователем аппликатуры для аккордов этой песни: ключ — символ аккорда, значение — строка ладов (например, "0-0-0-3").
   */
  customVoicings?: Record<string, string>;
}

/**
 * Сохранённая пользователем аппликатура в избранном.
 */
export interface FavoriteChordItem {
  id: string;
  symbol: string;
  tuningId: TuningId;
  frets: readonly [number, number, number, number];
  createdAt: number;
}

/**
 * Сохранённая пользователем любимая аккордовая прогрессия.
 */
export interface FavoriteProgressionItem {
  id: string;
  title: string;
  progression: string;
  tuningId: TuningId;
  bpm: number;
  createdAt: number;
}

/**
 * Пользовательская типовая прогрессия в ступенях для раздела «Тональности».
 */
export interface CustomDegreeProgressionItem {
  id: string;
  name: string;
  numerals: readonly string[];
  description?: string;
  mode?: 'major' | 'minor';
}

/**
 * Пользовательская гамма / звукоряд для раздела «Гаммы».
 */
export interface CustomScaleItem {
  id: string;
  name: string;
  intervals: readonly string[];
  description?: string;
}

/**
 * Направление или перкуссионное/артикуляционное действие одного шага боя.
 */
export type StrumDirection =
  | 'down'
  | 'up'
  | 'chuck'
  | 'thump'
  | 'fan'
  | 'rasgueado'
  | 'roll'
  | 'mute'
  | 'rest';

/**
 * Индекс струны укулеле (0 = 4-я G, 1 = 3-я C, 2 = 2-я E, 3 = 1-я A).
 */
export type StringIndex = 0 | 1 | 2 | 3;

/**
 * Пользовательский рисунок боя для Джем-лупера.
 */
export interface CustomStrumPatternItem {
  id: string;
  name: string;
  steps: readonly StrumDirection[];
}

/**
 * Шаг комбинированного перебора: одна струна, одновременный щипок нескольких струн (массив) или действие из боя.
 */
export type PickStep = StringIndex | readonly StringIndex[] | StrumDirection;

/**
 * Пользовательский рисунок перебора (включая комбинированные с боем) для Джем-лупера.
 */
export interface CustomPickPatternItem {
  id: string;
  name: string;
  stringSequence: readonly PickStep[];
}

/**
 * Точка статистики прохождения раунда в Тренажёре с фиксацией уровня сложности.
 */
export interface TrainerStatPoint {
  id: string;
  mode: 'piano' | 'intervals' | 'pitch';
  accuracyPercent: number;
  difficultyLevel: number;
  difficultyLabel: string;
}

/**
 * Сохранённый результат ИИ-распознавания аудио в MIDI.
 */
export type AiChannelMode =
  | 'mono'
  | 'stereo-left'
  | 'stereo-right'
  | 'stereo-l-melody-r-accomp'
  | 'stereo-r-melody-l-accomp';

export interface AiMidiGenerationItem {
  id: string;
  fileName: string;
  notesCount: number;
  durationSec: number;
  channelMode: AiChannelMode;
  createdAt: number;
  midiBase64: string;
  configSignature?: string;
  settingsTooltip?: string;
}
