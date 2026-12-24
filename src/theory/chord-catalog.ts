import { ChordType } from '@tonaljs/tonal';
import { generateChordVoicings, type VoicingSearchOptions } from './chord-generator';

export interface ChordTypeOption {
  id: string;
  label: string;
}

/**
 * Основные кнопки типов аккордов в библиотеке (включая пауэр-аккорд 5).
 */
export const PRIMARY_CHORD_TYPES: readonly ChordTypeOption[] = Array.of(
  { id: 'maj', label: 'Major' },
  { id: 'm', label: 'm' },
  { id: '5', label: '5' },
  { id: '7', label: '7' },
  { id: 'maj7', label: 'maj7' },
  { id: 'm7', label: 'm7' },
  { id: 'dim', label: 'dim' },
  { id: 'aug', label: 'aug' },
  { id: 'sus2', label: 'sus2' },
  { id: 'sus4', label: 'sus4' },
  { id: 'add9', label: 'add9' },
  { id: '6', label: '6' },
  { id: 'm6', label: 'm6' },
  { id: '9', label: '9' },
  { id: 'm7b5', label: 'm7b5' },
);

/**
 * Популярные аккорды для вкладки «Таблица → Основные».
 */
export const BASIC_CHART_CHORDS: readonly string[] = Array.of(
  'C',
  'Cm',
  'C7',
  'Cmaj7',
  'C6',
  'Cadd9',
  'Csus4',
  'D',
  'Dm',
  'D7',
  'Dm7',
  'E',
  'Em',
  'E7',
  'Em7',
  'F',
  'Fm',
  'F7',
  'Fmaj7',
  'G',
  'Gm',
  'G7',
  'Gm7',
  'A',
  'Am',
  'A7',
  'Am7',
  'Bb',
  'Bm',
  'B7',
  'Bm7b5',
);

/**
 * Ходовые укулеле-аккорды (6, add9, sus, 9, пауэр-аккорды), часто играемые без квинты или тоники.
 */
export const UKULELE_CHART_CHORDS: readonly string[] = Array.of(
  'C6',
  'Am7',
  'Cadd9',
  'Csus4',
  'C5',
  'D6',
  'D7',
  'D9',
  'Dsus2',
  'D5',
  'Em7',
  'E7',
  'E5',
  'Fadd9',
  'F6',
  'Fmaj7',
  'G6',
  'Gadd9',
  'Gsus4',
  'G5',
  'Am6',
  'A6',
  'A9',
  'Asus4',
  'Bb6',
  'Bbmaj7',
  'B7',
  'Bm7',
);

/**
 * Возвращает полный отсортированный список суффиксов аккордов из Tonal (quartal, m9, 7b9 и т.д.).
 */
/**
 * Канонизирует суффикс, возвращённый Chord.detect, к формату каталога getAllTonalChordSuffixes.
 */
export function canonicalizeDetectedSuffix(rawSuffix: string): string {
  if (!rawSuffix || rawSuffix === 'M') return 'maj';
  for (const entry of ChordType.all()) {
    if (entry.aliases.includes(rawSuffix) || entry.name === rawSuffix) {
      return entry.aliases.find((a) => a.trim().length > 0) ?? entry.name ?? rawSuffix;
    }
  }
  return rawSuffix;
}

export function getAllTonalChordSuffixes(): readonly string[] {
  const unique = new Set<string>(Array.of('maj', 'quartal'));
  for (const entry of ChordType.all()) {
    const alias = entry.aliases.find((a) => a.trim().length > 0) ?? entry.name;
    if (alias && alias.trim().length > 0) {
      unique.add(alias.trim());
    }
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b));
}

/**
 * Оставляет только суффиксы, для которых на укулеле есть хотя бы одна аппликатура.
 */
export function getPlayableChordSuffixes(
  root: string,
  tuningStrings: readonly [string, string, string, string],
  options: VoicingSearchOptions = { omissionMode: 'all' },
): string[] {
  return getAllTonalChordSuffixes().filter((suf) => {
    const sym = suf === 'maj' ? root : `${root}${suf}`;
    return generateChordVoicings(sym, tuningStrings, 12, options).length > 0;
  });
}

/**
 * Преобразует внутренние коды суффиксов Tonal (mMaj7b6, mM9, oM7, Mb5) в общепринятую музыкальную запись.
 */
export function formatChordSuffixDisplay(rawSuffix: string): string {
  if (rawSuffix === 'maj' || rawSuffix === 'M') return 'Major';
  return rawSuffix
    .replace(/^m(?:Maj|M)(\d+)(.*)$/, 'm(maj$1)$2')
    .replace(/^mb6M7$/, 'm(maj7)b6')
    .replace(/^o7M7$/, 'dim7(maj7)')
    .replace(/^oM7$/, 'dim(maj7)')
    .replace(/^Mb5$/, '(b5)')
    .replace(/^m11A$/, 'm11#11')
    .replace(/^Madd/, 'add')
    .replace(/^M#5/, 'maj#5')
    .replace(/^M(\d+)/, 'maj$1');
}

/**
 * Форматирует полное имя аккорда для заголовков и подсказок (например, C#o7M7 -> C#dim7(maj7)).
 */
export function formatFullChordSymbol(symbol: string): string {
  const [mainPart, bassPart] = symbol.split('/');
  const match = /^([A-G](?:#|b)?)(.*)$/.exec(mainPart ?? '');
  if (!match) return symbol;

  const root = match[1] ?? '';
  const suffix = match[2] ?? '';
  const formattedSuffix =
    suffix === 'maj' || suffix === 'M' || suffix === '' ? '' : formatChordSuffixDisplay(suffix);
  return bassPart ? `${root}${formattedSuffix}/${bassPart}` : `${root}${formattedSuffix}`;
}

/**
 * Компактное музыкальное обозначение для узких диаграмм (например, C#o7M7 -> C#°7M7, C#o -> C#°).
 */
export function formatCompactChordSymbol(symbol: string): string {
  const [mainPart, bassPart] = symbol.split('/');
  const match = /^([A-G](?:#|b)?)(.*)$/.exec(mainPart ?? '');
  if (!match) return symbol;

  const root = match[1] ?? '';
  const rawSuffix = match[2] ?? '';
  const cleanSuffix =
    rawSuffix === 'maj' || rawSuffix === 'M'
      ? ''
      : rawSuffix
          .replace(/^o(?=$|7|M7)/, '°')
          .replace(/^m(?:Maj|M)(\d+)(.*)$/, 'm(maj$1)$2')
          .replace(/^mb6M7$/, 'm(maj7)b6')
          .replace(/^Mb5$/, '(b5)')
          .replace(/^m11A$/, 'm11#11')
          .replace(/^Madd/, 'add')
          .replace(/^M#5/, 'maj#5')
          .replace(/^M(\d+)/, 'maj$1');
  return bassPart ? `${root}${cleanSuffix}/${bassPart}` : `${root}${cleanSuffix}`;
}
