import { describe, expect, test } from 'bun:test';
import { Chord, Note } from '@tonaljs/tonal';
import { getStandardTunings } from '../utils/preset-toml';
import { BASIC_CHART_CHORDS, UKULELE_CHART_CHORDS } from './chord-catalog';
import { generateChordVoicings } from './chord-generator';
import {
  BASIC_MINIMUM_CHART_CHORDS,
  buildVoicingFromFrets,
  CORE_TWENTY_FIVE_CHART_CHORDS,
  EASY_VOICINGS_CHART_CHORDS,
} from './chord-table-presets';
import { getChromaAtFret } from './fretboard-math';

const INSTRUMENT_HASH_PREFIX = 'heavy-ukulele-chords-';
const HIGH_G = getStandardTunings()['high-g'];

/**
 * Проверяет, что зажатая аппликатура состоит исключительно из нот указанного аккорда.
 */
function assertFretsMatchChordTheory(
  symbol: string,
  frets: readonly [number, number, number, number],
  strings: readonly [string, string, string, string],
): void {
  const parsed = Chord.get(symbol);
  expect(parsed.empty).toBe(false);

  const expectedChromas = new Set(
    parsed.notes.map((n) => Note.chroma(n)).filter((c): c is number => c !== undefined),
  );

  const actualChromas = new Set<number>();
  for (let i = 0; i < strings.length; i += 1) {
    const fret = frets.at(i) ?? -1;
    const openNote = strings.at(i);
    if (fret >= 0 && openNote) {
      actualChromas.add(getChromaAtFret(openNote, fret));
    }
  }

  expect(actualChromas.size).toBeGreaterThanOrEqual(3);
  for (const ch of actualChromas) {
    expect(expectedChromas.has(ch)).toBe(true);
  }
}

describe(`${INSTRUMENT_HASH_PREFIX}tables: Таблицы аккордов, порядок и эталонные пресеты`, () => {
  test('Пресет «Базовый минимум» (12 аккордов): точное совпадение нот и метаданных пальцев', () => {
    expect(BASIC_MINIMUM_CHART_CHORDS.length).toBe(12);
    const seen = new Set<string>();

    for (const entry of BASIC_MINIMUM_CHART_CHORDS) {
      expect(seen.has(entry.chord)).toBe(false);
      seen.add(entry.chord);

      assertFretsMatchChordTheory(entry.chord, entry.frets, HIGH_G);
      const built = buildVoicingFromFrets(entry.frets);
      expect(built.frets).toEqual(entry.frets);
      expect(built.baseFret).toBeGreaterThanOrEqual(1);
    }
  });

  test('Пресет «Основные» (36 аккордов): отсутствие дубликатов и корректное определение баррэ', () => {
    expect(CORE_TWENTY_FIVE_CHART_CHORDS.length).toBe(36);
    const seen = new Set<string>();

    for (const entry of CORE_TWENTY_FIVE_CHART_CHORDS) {
      expect(seen.has(entry.chord)).toBe(false);
      seen.add(entry.chord);

      assertFretsMatchChordTheory(entry.chord, entry.frets, HIGH_G);
      const built = buildVoicingFromFrets(entry.frets);
      if (built.barreFret !== null) {
        expect(built.barreFromString).not.toBeNull();
        expect(built.barreToString).not.toBeNull();
      }
    }
  });

  test('Списки «Простые аппликатуры», «Основные» и «Укулеле» не содержат дубликатов и имеют аппликатуры', () => {
    const lists = Array.of(
      { name: 'EASY_VOICINGS_CHART_CHORDS', items: EASY_VOICINGS_CHART_CHORDS },
      { name: 'BASIC_CHART_CHORDS', items: BASIC_CHART_CHORDS },
      { name: 'UKULELE_CHART_CHORDS', items: UKULELE_CHART_CHORDS },
    );

    for (const group of lists) {
      const unique = new Set(group.items);
      expect(unique.size).toBe(group.items.length);

      for (const sym of group.items) {
        const voicings = generateChordVoicings(sym, HIGH_G, 10, { omissionMode: 'all' });
        expect(voicings.length).toBeGreaterThan(0);
      }
    }
  });
});
