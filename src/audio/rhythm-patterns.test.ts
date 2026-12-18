import { describe, expect, test } from 'bun:test';
import { FINGERPICKING_PATTERNS } from './fingerpicking-patterns';
import { REAL_STRUM_PATTERNS, resolveStrumSteps, type StrumDirection } from './strum-patterns';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

const VALID_DIRECTIONS = new Set<StrumDirection>(
  Array.of('down', 'up', 'chuck', 'thump', 'fan', 'rasgueado', 'roll', 'mute', 'rest'),
);

describe(`[${INSTRUMENT_HASH_PREFIX}rhythm] Каталоги рисунков боя (strum) и перебора (fingerpicking)`, () => {
  test('Все рисунки боя (REAL_STRUM_PATTERNS) имеют уникальные ID, валидный размер и корректные акценты', () => {
    expect(REAL_STRUM_PATTERNS.length).toBeGreaterThanOrEqual(30);

    const seenIds = new Set<string>();
    const seenNames = new Set<string>();

    for (const pat of REAL_STRUM_PATTERNS) {
      expect(seenIds.has(pat.id)).toBe(false);
      expect(seenNames.has(pat.name)).toBe(false);
      seenIds.add(pat.id);
      seenNames.add(pat.name);

      // Проверка соответствия длины сетки музыкальному размеру
      if (pat.meter === '3/4' || pat.meter === '6/8') {
        expect(pat.steps.length).toBe(6);
      } else {
        expect(Array.of(8, 12, 14).includes(pat.steps.length)).toBe(true);
      }

      // Все шаги должны быть допустимыми направлениями/приёмами боя
      for (const dir of pat.steps) {
        expect(VALID_DIRECTIONS.has(dir)).toBe(true);
      }

      // Индексы акцентов не должны выходить за пределы массива шагов
      for (const accIdx of pat.accents) {
        expect(accIdx).toBeGreaterThanOrEqual(0);
        expect(accIdx).toBeLessThan(pat.steps.length);
      }
    }
  });

  test('resolveStrumSteps корректно разворачивает встроенные, пользовательские и неизвестные паттерны', () => {
    const islandSteps = resolveStrumSteps('island');
    expect(islandSteps.length).toBe(8);
    expect(islandSteps.at(0)).toEqual({ beatIndex: 0, direction: 'down', accent: true });
    expect(islandSteps.at(1)).toEqual({ beatIndex: 1, direction: 'rest', accent: false });

    // Пользовательский паттерн
    const customDirs = Array.of<StrumDirection>('thump', 'up', 'chuck', 'up');
    const resolvedCustom = resolveStrumSteps('custom', customDirs);
    expect(resolvedCustom.length).toBe(4);
    expect(resolvedCustom.at(0)?.direction).toBe('thump');
    expect(resolvedCustom.at(0)?.accent).toBe(true);
    expect(resolvedCustom.at(2)?.direction).toBe('chuck');
    expect(resolvedCustom.at(2)?.accent).toBe(false);

    // Неизвестный ID откатывается на первый паттерн каталога ('island')
    const fallbackSteps = resolveStrumSteps('non-existent-id');
    expect(fallbackSteps).toEqual(islandSteps);
  });

  test('Все рисунки перебора и комбо (FINGERPICKING_PATTERNS) используют только 4 струны укулеле (0..3) без дублей в щипке', () => {
    expect(FINGERPICKING_PATTERNS.length).toBeGreaterThanOrEqual(18);

    const seenIds = new Set<string>();
    const seenNames = new Set<string>();

    for (const pat of FINGERPICKING_PATTERNS) {
      expect(seenIds.has(pat.id)).toBe(false);
      expect(seenNames.has(pat.name)).toBe(false);
      seenIds.add(pat.id);
      seenNames.add(pat.name);

      expect(Array.of(6, 8).includes(pat.stringSequence.length)).toBe(true);

      for (const step of pat.stringSequence) {
        if (typeof step === 'number') {
          expect(step).toBeGreaterThanOrEqual(0);
          expect(step).toBeLessThanOrEqual(3);
        } else if (Array.isArray(step)) {
          expect(step.length).toBeGreaterThanOrEqual(2);
          expect(step.length).toBeLessThanOrEqual(4);
          const uniqueStrings = new Set<number>(step);
          expect(uniqueStrings.size).toBe(step.length);
          for (const strIdx of step) {
            expect(strIdx).toBeGreaterThanOrEqual(0);
            expect(strIdx).toBeLessThanOrEqual(3);
          }
        } else {
          expect(VALID_DIRECTIONS.has(step as StrumDirection)).toBe(true);
        }
      }
    }
  });
});
