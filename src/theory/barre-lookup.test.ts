import { describe, expect, test } from 'bun:test';
import { Chord, Note } from '@tonaljs/tonal';
import { findBarrePositionsForChord, MOVABLE_BARRE_SHAPES } from './barre-lookup';
import { getChromaticRoots } from './fretboard-math';
import { collectSoundingChromas, getUkuleleTuningCases } from './test-helpers';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

describe(`[${INSTRUMENT_HASH_PREFIX}barre-lookup] Подбор позиций подвижных форм баррэ`, () => {
  for (const tuning of getUkuleleTuningCases()) {
    if (!tuning.isStandardIntervalProfile) continue;

    test(`Строй "${tuning.id}": находит валидные позиции баррэ для всех 12 тоник и 4 типов (maj, m, 7, m7)`, () => {
      const qualities = Array.of('maj' as const, 'm' as const, '7' as const, 'm7' as const);

      for (const rootObj of getChromaticRoots()) {
        for (const quality of qualities) {
          const matches = findBarrePositionsForChord(rootObj.id, quality, tuning.strings, 11);
          expect(matches.length).toBeGreaterThan(0);

          const symbol = `${rootObj.id}${quality === 'maj' ? '' : quality}`;
          const parsed = Chord.get(symbol);
          const allowedChromas = new Set(
            parsed.notes.map((n) => Note.chroma(n)).filter((c): c is number => c !== undefined),
          );

          for (const m of matches) {
            const sounding = collectSoundingChromas(m.voicing.frets, tuning.strings);
            expect(sounding.size).toBeGreaterThanOrEqual(3);
            for (const ch of sounding) {
              expect(allowedChromas.has(ch)).toBe(true);
            }
          }
        }
      }
    });
  }

  test('Все базовые формы MOVABLE_BARRE_SHAPES имеют корректные границы баррэ и аппликатуру', () => {
    expect(MOVABLE_BARRE_SHAPES.length).toBe(4);
    for (const shape of MOVABLE_BARRE_SHAPES) {
      expect(shape.barreFrom).toBeLessThanOrEqual(shape.barreTo);
      expect(shape.baseFrets.length).toBe(4);
      expect(shape.fingers.length).toBe(4);
    }
  });
});
