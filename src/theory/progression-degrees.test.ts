import { describe, expect, test } from 'bun:test';
import { Chord, Key, Note } from '@tonaljs/tonal';
import { ALL_DEGREE_CADENCES } from '../data/famous-progressions';
import { buildProgressionFromDegrees } from './chord-substitutions';
import { getFunctionalHarmonyGroups } from './functional-harmony';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const ALL_TWELVE_TONICS = Array.of('C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db');

describe(`[${INSTRUMENT_HASH_PREFIX}degrees] Построение прогрессий по ступеням, функциональные группы и модуляция`, () => {
  test('Базовые мажорные и минорные обороты (I-V-vi-IV, ii7-V7-Imaj7, i-bVII-bVI-V7)', () => {
    expect(buildProgressionFromDegrees('C', Array.of('I', 'V', 'vi', 'IV'))).toEqual(
      Array.of('C', 'G', 'Am', 'F'),
    );
    expect(buildProgressionFromDegrees('G', Array.of('I', 'V', 'vi', 'IV'))).toEqual(
      Array.of('G', 'D', 'Em', 'C'),
    );
    expect(buildProgressionFromDegrees('F', Array.of('ii7', 'V7', 'Imaj7'))).toEqual(
      Array.of('Gm7', 'C7', 'Fmaj7'),
    );
    expect(buildProgressionFromDegrees('A', Array.of('i', 'bVII', 'bVI', 'V7'))).toEqual(
      Array.of('Am', 'G', 'F', 'E7'),
    );
  });

  test('Модуляция прогрессии между тональностями сохраняет интервальные сдвиги', () => {
    const numerals = Array.of('I', 'vi', 'ii7', 'V7');
    const inC = buildProgressionFromDegrees('C', numerals);
    const inEb = buildProgressionFromDegrees('Eb', numerals);

    expect(inC).toEqual(Array.of('C', 'Am', 'Dm7', 'G7'));
    expect(inEb).toEqual(Array.of('Eb', 'Cm', 'Fm7', 'Bb7'));

    // Каждый аккорд после модуляции из C в Eb должен быть ровно на +3 полутона (малую терцию) выше
    for (let i = 0; i < numerals.length; i += 1) {
      const rootC = Chord.get(inC.at(i) ?? '').tonic ?? 'C';
      const rootEb = Chord.get(inEb.at(i) ?? '').tonic ?? 'Eb';
      const chromaC = Note.chroma(rootC) ?? 0;
      const chromaEb = Note.chroma(rootEb) ?? 0;
      expect((chromaEb - chromaC + 12) % 12).toBe(3);
    }
  });

  test('Поддержка побочных доминант (V7/ii, V7/V, V7/vi) и полууменьшённых аккордов (ii7b5)', () => {
    const secondaryDoms = buildProgressionFromDegrees(
      'C',
      Array.of('I', 'V7/ii', 'ii7', 'V7/V', 'V7'),
    );
    expect(secondaryDoms).toEqual(Array.of('C', 'A7', 'Dm7', 'D7', 'G7'));

    const minorJazz = buildProgressionFromDegrees('D', Array.of('ii7b5', 'V7', 'i'));
    expect(minorJazz).toEqual(Array.of('Em7b5', 'A7', 'Dm'));
  });

  test('Все каталожные прогрессии (ALL_DEGREE_CADENCES) строятся без ошибок во всех 12 тональностях', () => {
    expect(ALL_DEGREE_CADENCES.length).toBeGreaterThan(50);

    for (const cadence of ALL_DEGREE_CADENCES) {
      for (const tonic of ALL_TWELVE_TONICS) {
        const baseTonic =
          cadence.mode === 'minor' && cadence.relativeMajorDegrees
            ? Key.minorKey(tonic).relativeMajor
            : tonic;

        const built = buildProgressionFromDegrees(baseTonic, cadence.numerals);
        expect(built.length).toBe(cadence.numerals.length);

        for (const sym of built) {
          expect(sym.trim().length).toBeGreaterThan(0);
          const basePart = sym.split('/').at(0) ?? sym;
          const normalized = basePart
            .replace(/m\((?:maj7|M7)\)/g, 'mMaj7')
            .replace(/\((maj7|M7|add9|add4|add2|b9|#9|b5|#5|b13|#11)\)/g, '$1');
          const parsed = Chord.get(normalized);
          expect(parsed.empty).toBe(false);
        }
      }
    }
  });

  test('Функциональные группы (T / S / D) корректно формируют главные и побочные аккорды', () => {
    const cMajorGroups = getFunctionalHarmonyGroups('C major');
    expect(cMajorGroups.tonicMain.map((c) => c.symbol)).toEqual(Array.of('C', 'Cmaj7'));
    expect(cMajorGroups.subdominantMain.map((c) => c.symbol)).toEqual(Array.of('F', 'Fmaj7'));
    expect(cMajorGroups.dominantMain.map((c) => c.symbol)).toEqual(Array.of('G', 'G7'));
    expect(cMajorGroups.tonicGroup.map((c) => c.symbol)).toContain('Am');
    expect(cMajorGroups.subdominantGroup.map((c) => c.symbol)).toContain('Dm');

    const aMinorGroups = getFunctionalHarmonyGroups('A minor');
    expect(aMinorGroups.tonicMain.map((c) => c.symbol)).toEqual(Array.of('Am', 'Am7'));
    expect(aMinorGroups.subdominantMain.map((c) => c.symbol)).toEqual(Array.of('Dm', 'Dm7'));
    expect(aMinorGroups.dominantMain.map((c) => c.symbol)).toContain('E7');
    expect(aMinorGroups.tonicGroup.map((c) => c.symbol)).toContain('C');
  });
});
