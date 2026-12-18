import { describe, expect, test } from 'bun:test';
import { Chord, Key, Note, Scale } from '@tonaljs/tonal';
import { ALL_DEGREE_CADENCES } from '../data/famous-progressions';
import { INTERVAL_CHORD_POOL } from '../data/trainer-questions';
import { UKULELE_DAILY_TIPS } from '../data/uke-tips';
import { enDictionary } from '../i18n/en';
import { ruDictionary } from '../i18n/ru';
import { generateChordVoicings } from './chord-generator';
import { detectChordsFromFrets, detectUkuleleChordsDetailed } from './chord-namer';
import { transposeSingleChord } from './chordpro-parser';
import { getChromaticRoots, getNoteMidiCached } from './fretboard-math';
import { analyzeChordProgression } from './progression-analyzer';
import { collectSoundingChromas, getUkuleleTuningCases } from './test-helpers';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const HIGH_G = Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [
  string,
  string,
  string,
  string,
];
const LOW_G = Array.of('G3', 'C4', 'E4', 'A4') as unknown as readonly [
  string,
  string,
  string,
  string,
];

describe(`[${INSTRUMENT_HASH_PREFIX}theory-invariants] Глубокие инварианты музыкальной теории`, () => {
  test('1. Регистр римских ступеней (заглавные = мажор, строчные = минор/уменьш.) точен во всех 24 тональностях', () => {
    const majorKeys = Array.of('C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db');
    for (const tonic of majorKeys) {
      const diatonic = Key.majorKey(tonic).chords;
      const analysis = analyzeChordProgression(diatonic.join(' '), HIGH_G);
      expect(analysis.chords.length).toBe(7);

      // В мажоре: I (0), IV (3), V (4) — заглавные; ii (1), iii (2), vi (5), vii° (6) — строчные
      for (const idx of Array.of(0, 3, 4)) {
        const rn = analysis.chords.at(idx)?.romanNumeral ?? '';
        expect(rn).toBe(rn.toUpperCase());
      }
      for (const idx of Array.of(1, 2, 5, 6)) {
        const rn = analysis.chords.at(idx)?.romanNumeral ?? '';
        expect(rn).toBe(rn.toLowerCase());
      }
      expect(analysis.chords.at(6)?.romanNumeral).toContain('°');
    }

    const minorKeys = Array.of('A', 'E', 'B', 'F#', 'C#', 'G#', 'D', 'G', 'C', 'F', 'Bb', 'Eb');
    for (const tonic of minorKeys) {
      const diatonic = Key.minorKey(tonic).natural.chords;
      const analysis = analyzeChordProgression(diatonic.join(' '), HIGH_G);
      expect(analysis.chords.length).toBe(7);

      // В натуральном миноре: i (0), ii° (1), iv (3), v (4) — строчные; III (2), VI (5), VII (6) — заглавные
      for (const idx of Array.of(0, 1, 3, 4)) {
        const rn = analysis.chords.at(idx)?.romanNumeral ?? '';
        expect(rn).toBe(rn.toLowerCase());
      }
      for (const idx of Array.of(2, 5, 6)) {
        const rn = analysis.chords.at(idx)?.romanNumeral ?? '';
        const romanDigits = rn.replace(/^b/, '').replace(/\/x$/, '');
        expect(romanDigits).toBe(romanDigits.toUpperCase());
      }
      expect(analysis.chords.at(1)?.romanNumeral).toContain('°');
    }
  });

  test('2. Слэш-аккорды (C/E, G/B, Am/G) содержат указанную басовую ноту и согласованы с определителем', () => {
    const triadSlashCases = Array.of(
      { symbol: 'C/E', bass: 'E' },
      { symbol: 'C/G', bass: 'G' },
      { symbol: 'G/B', bass: 'B' },
    );

    for (const tuning of getUkuleleTuningCases()) {
      const casesForTuning =
        tuning.id === 'high-g' || tuning.id === 'low-g'
          ? Array.of(...triadSlashCases, { symbol: 'Am/G', bass: 'G' })
          : triadSlashCases;

      for (const sc of casesForTuning) {
        const voicings = generateChordVoicings(sc.symbol, tuning.strings, 12, {
          omissionMode: 'all',
          allowMutedStrings: true,
        });
        expect(voicings.length).toBeGreaterThan(0);

        const bassChroma = Note.chroma(sc.bass) ?? 0;
        for (const v of voicings) {
          const soundingChromas = collectSoundingChromas(v.frets, tuning.strings);
          expect(soundingChromas.has(bassChroma)).toBe(true);
        }
      }
    }

    // В Low-G форма C/G (0-0-0-3 -> G3, C4, E4, C5) имеет самый низкий бас G3 и распознаётся определителем
    const lowGCoverG = detectChordsFromFrets(
      Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number],
      LOW_G,
    );
    expect(lowGCoverG).toContain('C/G');
  });

  test('3. Все примеры аппликатур и интервальных формул в обучающих текстах (uke-tips и i18n) математически верны', () => {
    // Проверяем формулы натурального мажора (Т-Т-П-Т-Т-Т-П = 2,2,1,2,2,2,1) и минора (2,1,2,2,1,2,2) в справке
    expect(ruDictionary.analyzer_guide_body).toContain('Т – Т – П – Т – Т – Т – П');
    expect(ruDictionary.analyzer_guide_body).toContain('Т – П – Т – Т – П – Т – Т');
    expect(enDictionary.analyzer_guide_body).toContain('W – W – H – W – W – W – H');
    expect(enDictionary.analyzer_guide_body).toContain('W – H – W – W – H – W – W');

    // Проверяем совет #12: Cdim7 — 2323
    const tip12 = UKULELE_DAILY_TIPS.find((item) => item.id === 12);
    expect(tip12?.ru).toContain('2323');
    const cDim7Matches = detectChordsFromFrets(
      Array.of(2, 3, 2, 3) as unknown as readonly [number, number, number, number],
      HIGH_G,
    );
    expect(cDim7Matches.some((m) => m === 'Cdim7' || m.startsWith('Cdim7/'))).toBe(true);

    // Проверяем справку namer_ukulele_variants_help: [2 0 2 0] -> F#dim по строгой теории и D7 / Am6 в укулеле-вариантах
    expect(ruDictionary.namer_ukulele_variants_help).toContain('[2 0 2 0]');
    const shape2020 = detectUkuleleChordsDetailed(
      Array.of(2, 0, 2, 0) as unknown as readonly [number, number, number, number],
      HIGH_G,
    );
    expect(shape2020.exactMatches.some((m) => m.startsWith('F#dim'))).toBe(true);
    const ukeSymbols2020 = shape2020.ukuleleVariants.map((v) => v.symbol);
    expect(ukeSymbols2020).toContain('D7');
    expect(ukeSymbols2020).toContain('Am6');
  });

  test('4. Пул вопросов «Тренажёра слуха» (INTERVAL_CHORD_POOL) не содержит дублей и соответствует нотам', () => {
    expect(INTERVAL_CHORD_POOL.length).toBe(15);

    const semitoneToCode: Record<number, string> = {
      3: '3m',
      4: '3M',
      5: '4P',
      6: '4A',
      7: '5P',
      12: '8P',
      14: '9M',
    };

    for (const q of INTERVAL_CHORD_POOL) {
      // Отсутствие дубликатов среди вариантов ответа
      expect(new Set(q.optionsRu).size).toBe(q.optionsRu.length);
      expect(new Set(q.optionsEn).size).toBe(q.optionsEn.length);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.optionsRu.length);

      const correctRu = q.optionsRu.at(q.correctIndex) ?? '';
      const correctEn = q.optionsEn.at(q.correctIndex) ?? '';

      if (q.midiNotes.length === 2) {
        const diff = (q.midiNotes.at(1) ?? 60) - (q.midiNotes.at(0) ?? 60);
        const expectedCode = semitoneToCode[diff] ?? '';
        expect(correctRu).toContain(expectedCode);
        expect(correctEn).toContain(expectedCode);
      } else {
        const noteNames = q.midiNotes.map((m) => Note.fromMidiSharps(m));
        const detected = Chord.detect(noteNames);
        expect(detected.length).toBeGreaterThan(0);
      }
    }
  });

  test('5. Симметричные структуры (dim7 с шагом 3 лада, aug с шагом 4 лада, целотонный лад) сохраняют состав нот', () => {
    // Уменьшённый септаккорд (0-1-0-1 в High-G = Gdim7) при сдвиге на +3 лада (3-4-3-4) даёт те же самые 4 ноты
    const baseDim7 = collectSoundingChromas(Array.of(0, 1, 0, 1), HIGH_G);
    const shiftedDim7 = collectSoundingChromas(Array.of(3, 4, 3, 4), HIGH_G);
    expect(Array.from(baseDim7).sort()).toEqual(Array.from(shiftedDim7).sort());

    // Увеличенное трезвучие Caug (1-0-0-3 в High-G -> G#4, C4, E4, C5) при сдвиге на +4 лада (5-4-4-7) даёт те же 3 ноты
    const baseAug = collectSoundingChromas(Array.of(1, 0, 0, 3), HIGH_G);
    const shiftedAug = collectSoundingChromas(Array.of(5, 4, 4, 7), HIGH_G);
    expect(Array.from(baseAug).sort()).toEqual(Array.from(shiftedAug).sort());

    // Целотонная гамма (whole tone) состоит ровно из 6 нот с шагом строго 2 полутона
    const wholeTone = Scale.get('C whole tone');
    expect(wholeTone.notes.length).toBe(6);
    for (let i = 0; i < wholeTone.notes.length - 1; i += 1) {
      const m1 = getNoteMidiCached(`${wholeTone.notes.at(i)}4`);
      const m2 = getNoteMidiCached(`${wholeTone.notes.at(i + 1)}4`);
      expect((m2 - m1 + 12) % 12).toBe(2);
    }
  });

  test('6. Транспонирование аккордов не порождает нечитаемых двойных знаков альтерации (## или bb)', () => {
    const chordRoots = getChromaticRoots().map((r) => r.id);
    const suffixes = Array.of('', 'm', '7', 'maj7', 'm7', 'dim7');

    for (const root of chordRoots) {
      for (const suf of suffixes) {
        const symbol = `${root}${suf}`;
        for (let shift = -12; shift <= 12; shift += 1) {
          const transposed = transposeSingleChord(symbol, shift);
          expect(transposed).not.toContain('##');
          expect(transposed).not.toContain('bb');
        }
      }
    }
  });

  test('7. Каталог прогрессий ALL_DEGREE_CADENCES строго соответствует своему ладу (major / minor)', () => {
    for (const cadence of ALL_DEGREE_CADENCES) {
      const baseDegrees = cadence.numerals.map((n) => n.split('/').at(0)?.trim() ?? '');

      if (cadence.mode === 'major') {
        // В мажорном списке не должно быть чисто минорных прогрессий с минорной тоникой i без мажорной I
        const hasMinorTonic = baseDegrees.some((d) => /^i(?:$|m|7|6|9)/.test(d));
        const hasMajorTonic = baseDegrees.some((d) => /^I(?:$|maj|6|7|9|add|sus)/.test(d));
        if (hasMinorTonic) {
          expect(hasMajorTonic).toBe(true);
        }
        // Названия мажорных прогрессий не содержат неоднозначного слова "Minor"
        expect(cadence.label.toLowerCase()).not.toContain('minor');
      } else if (!cadence.relativeMajorDegrees) {
        // В минорном списке (без относительной мажорной записи) не должно быть мажорной I на старте
        const first = baseDegrees.at(0) ?? '';
        expect(/^I(?:$|maj|6|7|9|add|sus)/.test(first)).toBe(false);
      }
    }
  });
});
