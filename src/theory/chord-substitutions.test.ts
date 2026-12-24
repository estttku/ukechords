import { describe, expect, test } from 'bun:test';
import { generateChordVoicings } from './chord-generator';
import {
  calculateChordTension,
  findOneFingerNeighbors,
  getHarmonicSubstitutions,
  suggestPassingChord,
} from './chord-substitutions';
import { getUkuleleTuningCases } from './test-helpers';

const INSTRUMENT_HASH_PREFIX = 'heavy-ukulele-chords-';

describe(`${INSTRUMENT_HASH_PREFIX}substitutions: Гармонические замены, напряжение и соседние аппликатуры`, () => {
  test('getHarmonicSubstitutions предлагает музыкально грамотные замены для мажора, минора и доминанты', () => {
    expect(getHarmonicSubstitutions('C')).toEqual(Array.of('Cmaj7', 'Cadd9', 'C6'));
    expect(getHarmonicSubstitutions('Am')).toEqual(Array.of('Am7', 'Am9', 'Am6'));

    // Для доминантсептаккорда G7 первым вариантом идёт тритоновая замена C#7 (Db7)
    const g7Subs = getHarmonicSubstitutions('G7');
    expect(g7Subs).toContain('C#7');
    expect(g7Subs).toContain('G9');
  });

  test('calculateChordTension корректно ранжирует напряжение от устойчивого мажора к диссонансному dim7', () => {
    const cMajor = calculateChordTension('C');
    const aMinor = calculateChordTension('Am');
    const g7 = calculateChordTension('G7');
    const bDim7 = calculateChordTension('Bdim7');

    expect(cMajor.level).toBe('low');
    expect(aMinor.percent).toBeGreaterThan(cMajor.percent);
    expect(g7.percent).toBeGreaterThan(aMinor.percent);
    expect(bDim7.level).toBe('high');
    expect(bDim7.percent).toBeGreaterThan(g7.percent);
  });

  test('suggestPassingChord подбирает вводный уменьшённый септаккорд на полтона ниже целевого', () => {
    expect(suggestPassingChord('Dm7')).toBe('C#dim7');
    expect(suggestPassingChord('Am')).toBe('G#dim7');
    expect(suggestPassingChord('G')).toBe('F#dim7');
  });

  test('findOneFingerNeighbors находит играбельные аккорды в 1 сдвиг пальца во всех строях укулеле', () => {
    for (const tuning of getUkuleleTuningCases()) {
      const baseVoicing = generateChordVoicings('C', tuning.strings, 10).at(0);
      expect(baseVoicing).toBeDefined();
      if (!baseVoicing) continue;

      const neighbors = findOneFingerNeighbors(baseVoicing.frets, tuning.strings, 'C');
      expect(neighbors.length).toBeGreaterThan(0);

      for (const nb of neighbors) {
        expect(nb.symbol).not.toBe('C');
        // Разница между исходной и соседней аппликатурой должна быть ровно в 1 струну и ровно на ±1 лад
        let changedStrings = 0;
        for (let s = 0; s < 4; s += 1) {
          const diff = Math.abs((nb.frets.at(s) ?? 0) - (baseVoicing.frets.at(s) ?? 0));
          if (diff > 0) {
            expect(diff).toBe(1);
            changedStrings += 1;
          }
        }
        expect(changedStrings).toBe(1);
      }
    }

    // Проверка приоритета ходовых аккордов над редкими теоретическими (D#m7b5 [2, 3, 2, 4] в High-G)
    const highG = getUkuleleTuningCases().at(0)?.strings;
    if (highG) {
      const dSharpHalfDimFrets = Array.of(2, 3, 2, 4) as unknown as readonly [
        number,
        number,
        number,
        number,
      ];
      const neighbors = findOneFingerNeighbors(dSharpHalfDimFrets, highG, 'D#m7b5');
      const quartalIdx = neighbors.findIndex((n) => n.symbol.endsWith('quartal'));
      if (quartalIdx !== -1) {
        expect(quartalIdx).toBe(neighbors.length - 1);
      }
    }
  });
});
