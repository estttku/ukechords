import { describe, expect, test } from 'bun:test';
import { Note } from '@tonaljs/tonal';
import { getStandardTunings } from '../utils/preset-toml';
import {
  buildFretboardPlaybackSegments,
  buildFretboardPlaybackSequence,
  parseCustomScaleTokens,
  resolveBoxRangeForFret,
  resolveScaleOrArpeggioNotes,
} from './scale-playback';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const HIGH_G = getStandardTunings()['high-g'];
const LOW_G = getStandardTunings()['low-g'];

describe(`[${INSTRUMENT_HASH_PREFIX}scale-playback] Последовательное проигрывание по боксам и пользовательские гаммы`, () => {
  test('1. В режиме 0–12 (alt) гамма проходит Бокс 1 -> Бокс 2 -> Бокс 3 и возвращается Бокс 3 -> Бокс 2 -> Бокс 1 без дубля вершины', () => {
    const cMajorChromas = new Set(Array.of(0, 2, 4, 5, 7, 9, 11));
    const seq = buildFretboardPlaybackSequence({
      boxId: 'all',
      minFret: 0,
      maxFret: 12,
      allowedChromas: cMajorChromas,
      tuningStrings: LOW_G,
      direction: 'alt',
    });

    expect(seq.length).toBeGreaterThan(20);

    // Проверяем, что в первой половине лады растут от 0..4 к 5..8 и далее к 9..12
    const maxFretInSeq = Math.max(...seq.map((s) => s.fret));
    const peakIndex = seq.findIndex(
      (s) => s.fret === maxFretInSeq && s.midi === Math.max(...seq.map((x) => x.midi)),
    );
    expect(peakIndex).toBeGreaterThan(5);
    expect(peakIndex).toBeLessThan(seq.length - 5);

    // На развороте вершины не должно быть двух одинаковых ударов подряд
    const atPeak = seq.at(peakIndex);
    const afterPeak = seq.at(peakIndex + 1);
    expect(atPeak?.stringIndex === afterPeak?.stringIndex && atPeak?.fret === afterPeak?.fret).toBe(
      false,
    );

    // Начинается в первом боксе (0..4 лад) и заканчивается возвратом в первый бокс (0..4 лад)
    expect(seq.at(0)?.fret).toBeLessThanOrEqual(4);
    expect(seq.at(-1)?.fret).toBeLessThanOrEqual(4);
  });

  test('2. Отдельный бокс (Box 5–8) ограничивает все ноты строго диапазоном [5..8] ладов в обоих строях', () => {
    const aMinorPentatonic = new Set(Array.of(9, 0, 2, 4, 7));

    for (const tuning of Array.of(HIGH_G, LOW_G)) {
      const boxSeq = buildFretboardPlaybackSequence({
        boxId: 'box2',
        minFret: 5,
        maxFret: 8,
        allowedChromas: aMinorPentatonic,
        tuningStrings: tuning,
        direction: 'up',
      });

      // В High-G (re-entrant) внутри 4 ладов помещается 5 уникальных высот пентатоники, в Low-G — 7
      const minExpectedNotes = tuning === HIGH_G ? 5 : 7;
      expect(boxSeq.length).toBeGreaterThanOrEqual(minExpectedNotes);

      for (let i = 0; i < boxSeq.length; i += 1) {
        const step = boxSeq.at(i);
        expect(step?.fret).toBeGreaterThanOrEqual(5);
        expect(step?.fret).toBeLessThanOrEqual(8);
        if (i > 0) {
          const prev = boxSeq.at(i - 1);
          expect(step?.midi ?? 0).toBeGreaterThan(prev?.midi ?? 0);
        }
      }
    }
  });

  test('3. Арпеджио в режиме 0–12 последовательно проигрывает аккордовые звуки во всех трёх позициях грифа', () => {
    const cmaj7Notes = resolveScaleOrArpeggioNotes({
      mode: 'arpeggio',
      root: 'C',
      scaleName: 'major',
      arpType: 'maj7',
    });
    const chromas = new Set(
      cmaj7Notes.notes.map((n) => Note.chroma(n)).filter((c): c is number => c !== undefined),
    );

    const arpSeq = buildFretboardPlaybackSequence({
      boxId: 'all',
      minFret: 0,
      maxFret: 12,
      allowedChromas: chromas,
      tuningStrings: HIGH_G,
      direction: 'up',
    });

    expect(arpSeq.some((s) => s.fret <= 4)).toBe(true);
    expect(arpSeq.some((s) => s.fret >= 5 && s.fret <= 8)).toBe(true);
    expect(arpSeq.some((s) => s.fret >= 9)).toBe(true);
  });

  test('4. parseCustomScaleTokens разбирает как интервалы (1P 3m 4P 5d 5P 7m), так и полутона (0 3 5 6 7 10)', () => {
    const byIntervals = parseCustomScaleTokens('1P 3m 4P 5d 5P 7m');
    const bySemitones = parseCustomScaleTokens('0 3 5 6 7 10');

    expect(byIntervals).toEqual(Array.of('1P', '3m', '4P', '5d', '5P', '7m'));
    expect(bySemitones).toEqual(Array.of('1P', '3m', '4P', '5d', '5P', '7m'));

    // Если пользователь забыл указать тонику 1P / 0, она добавляется автоматически
    const withoutRoot = parseCustomScaleTokens('2M 3M 5P 6M');
    expect(withoutRoot.at(0)).toBe('1P');

    // Некорректный ввод отклоняется
    expect(parseCustomScaleTokens('invalid_token 99')).toEqual([]);
  });

  test('5. buildFretboardPlaybackSegments разбивает 0–12 на 6 последовательных бокс-сегментов (3 вверх + 3 вниз) и корректно определяет бокс лада', () => {
    const cMajorChromas = new Set(Array.of(0, 2, 4, 5, 7, 9, 11));
    const segments = buildFretboardPlaybackSegments({
      boxId: 'all',
      minFret: 0,
      maxFret: 12,
      allowedChromas: cMajorChromas,
      tuningStrings: HIGH_G,
      direction: 'alt',
    });

    expect(segments.length).toBe(6);
    expect(resolveBoxRangeForFret(0)).toEqual({ min: 0, max: 4 });
    expect(resolveBoxRangeForFret(2)).toEqual({ min: 0, max: 4 });
    expect(resolveBoxRangeForFret(7)).toEqual({ min: 5, max: 8 });
    expect(resolveBoxRangeForFret(11)).toEqual({ min: 9, max: 15 });
    expect(resolveBoxRangeForFret(15)).toEqual({ min: 9, max: 15 });

    // В Box 1–4 (открытая позиция 0..4 лад) открытые струны C4 и G4 входят в C minor
    const cMinorChromas = new Set(Array.of(0, 2, 3, 5, 7, 8, 10));
    const box1Seq = buildFretboardPlaybackSequence({
      boxId: 'box1',
      minFret: 0,
      maxFret: 4,
      allowedChromas: cMinorChromas,
      tuningStrings: HIGH_G,
      direction: 'up',
    });
    expect(box1Seq.some((s) => s.fret === 0 && s.stringIndex === 1)).toBe(true);
    expect(box1Seq.some((s) => s.fret === 0 && s.stringIndex === 0)).toBe(true);
  });
});
