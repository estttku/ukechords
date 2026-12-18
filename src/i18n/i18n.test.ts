import { describe, expect, test } from 'bun:test';
import { getScaleDescriptionTooltip } from '../data/scale-descriptions';
import { PRIMARY_CHORD_TYPES } from '../theory/chord-catalog';
import { describeRareChordSuffix } from '../theory/chord-descriptions';
import { describeChordFullName } from '../theory/chord-substitutions';
import { enDictionary } from './en';
import { createTranslator, translate } from './index';
import { ruDictionary, type TranslationKey } from './ru';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

describe(`[${INSTRUMENT_HASH_PREFIX}i18n] Словари локализации RU/EN и справочные описания`, () => {
  test('Русский и английский словари имеют идентичный набор ключей без пустых значений', () => {
    const ruKeys = Object.keys(ruDictionary).sort();
    const enKeys = Object.keys(enDictionary).sort();

    expect(ruKeys).toEqual(enKeys);
    expect(ruKeys.length).toBeGreaterThan(250);

    for (const key of ruKeys as TranslationKey[]) {
      const ruVal = ruDictionary[key];
      const enVal = enDictionary[key];
      expect(typeof ruVal).toBe('string');
      expect(typeof enVal).toBe('string');
      expect(ruVal.trim().length).toBeGreaterThan(0);
      expect(enVal.trim().length).toBeGreaterThan(0);
    }
  });

  test('createTranslator и translate возвращают локализованные строки для ru и en', () => {
    const ruT = createTranslator('ru');
    const enT = createTranslator('en');

    expect(ruT.t('nav_chords')).toBe('Аккорды');
    expect(enT.t('nav_chords')).toBe('Chords');
    expect(translate('ru', 'tuning_high_g')).toContain('High-G');
    expect(translate('en', 'tuning_high_g')).toContain('High-G');
  });

  test('Описания аккордов (describeChordFullName, rareSuffix) и базовых гамм не пусты в обеих локалях', () => {
    for (const ct of PRIMARY_CHORD_TYPES) {
      const sym = ct.id === 'maj' ? 'C' : `C${ct.id}`;
      const descRu = describeChordFullName(sym, 'ru');
      const descEn = describeChordFullName(sym, 'en');
      expect(descRu.length).toBeGreaterThan(4);
      expect(descEn.length).toBeGreaterThan(4);
    }

    const rareSuffixes = Array.of('quartal', '7sus4', '69', '7alt', 'madd9');
    for (const suf of rareSuffixes) {
      expect(describeRareChordSuffix(suf, 'ru')).not.toBeNull();
      expect(describeRareChordSuffix(suf, 'en')).not.toBeNull();
    }

    const coreScales = Array.of(
      'major',
      'minor',
      'harmonic minor',
      'dorian',
      'phrygian',
      'lydian',
      'mixolydian',
      'major pentatonic',
      'minor pentatonic',
      'blues',
    );
    for (const sc of coreScales) {
      expect(getScaleDescriptionTooltip(sc, 'ru')).toBeDefined();
      expect(getScaleDescriptionTooltip(sc, 'en')).toBeDefined();
    }
  });
});
