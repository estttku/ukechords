import { describe, expect, test } from 'bun:test';
import { Chord, Note } from '@tonaljs/tonal';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BarreTrainerPanel } from '../components/BarreTrainerPanel';
import {
  buildBarreInstance,
  findBarrePositionsForChord,
  MOVABLE_BARRE_SHAPES,
} from './barre-lookup';
import { getChromaticRoots } from './fretboard-math';
import { collectSoundingChromas, getUkuleleTuningCases } from './test-helpers';

const INSTRUMENT_HASH_PREFIX = 'heavy-ukulele-chords-';

describe(`${INSTRUMENT_HASH_PREFIX}barre-lookup: Подбор позиций подвижных форм баррэ`, () => {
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
            expect(
              sounding.size,
              `Форма ${m.preset.id} (${m.symbol}) должна давать >=3 разных нот`,
            ).toBeGreaterThanOrEqual(3);
            for (const ch of sounding) {
              expect(
                allowedChromas.has(ch),
                `Лишняя хрома ${ch} в ${m.preset.id} (frets=${m.voicing.frets.join('-')}) для ${symbol} (allowed=${Array.from(allowedChromas).join(',')})`,
              ).toBe(true);
            }
          }
        }
      }
    });
  }

  test('Все базовые формы MOVABLE_BARRE_SHAPES имеют корректные границы баррэ и аппликатуру', () => {
    expect(MOVABLE_BARRE_SHAPES.length).toBe(8);
    for (const shape of MOVABLE_BARRE_SHAPES) {
      expect(shape.barreFrom).toBeLessThanOrEqual(shape.barreTo);
      expect(shape.baseFrets.length).toBe(4);
      expect(shape.fingers.length).toBe(4);
    }
  });

  test('BarreTrainerPanel отображает выбор опорной струны, позиции на грифе и синхронизирует выбор при сдвиге по ладам', () => {
    const highG = Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ];

    const markup = renderToStaticMarkup(
      createElement(BarreTrainerPanel, { tuningStrings: highG, leftHanded: false }),
    );

    // Присутствуют оба блока: выбор положения на грифе и выбор опорной струны и формы
    expect(markup).toMatch(/Выберите положение на грифе|Choose a position on the fretboard/);
    expect(markup).toMatch(
      /Или выберите опорную струну и форму|Or choose an anchor string and shape/,
    );
    expect(markup).toContain('A-Shape Major');
    expect(markup).toContain('E-Shape Major');

    // Проверка синхронизации: при сдвиге формы A-Shape Major на лад 10 получаем G#/Ab -> повторный поиск находит эту же позицию
    const aShapeMajor = MOVABLE_BARRE_SHAPES.at(0);
    expect(aShapeMajor).toBeDefined();
    if (!aShapeMajor) return;

    const shiftedPreview = buildBarreInstance(aShapeMajor, 10, highG);
    const derivedRoot = shiftedPreview.symbol.replace(/(?:m7|m|7)$/, '');
    const syncedMatches = findBarrePositionsForChord(derivedRoot, aShapeMajor.quality, highG, 11);

    expect(syncedMatches.some((m) => m.preset.id === aShapeMajor.id && m.fretShift === 10)).toBe(
      true,
    );
  });
});
