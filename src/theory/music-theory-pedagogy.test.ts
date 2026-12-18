import { describe, expect, test } from 'bun:test';
import { Chord, Key, Note, Scale } from '@tonaljs/tonal';
import {
  describeChordFullName,
  describeIntervalLabel,
  getHarmonicSubstitutions,
  suggestPassingChord,
} from './chord-substitutions';
import { getChromaticRoots } from './fretboard-math';
import { analyzeChordProgression } from './progression-analyzer';
import { getUkuleleTuningCases } from './test-helpers';
import { inspectVoicingBadges } from './voicing-badges';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const DIATONIC_LETTERS = Array.of('C', 'D', 'E', 'F', 'G', 'A', 'B');
const MAJOR_KEYS = Array.of('C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db');
const MINOR_KEYS = Array.of('A', 'E', 'B', 'F#', 'C#', 'G#', 'D', 'G', 'C', 'F', 'Bb', 'Eb');

describe(`[${INSTRUMENT_HASH_PREFIX}theory-audit] Педагогический аудит музыкальной теории`, () => {
  test('1. Орфография диатонических гамм: 7 уникальных букв без повторов (A и A#) во всех 24 тональностях', () => {
    for (const tonic of MAJOR_KEYS) {
      const scale = Key.majorKey(tonic).scale;
      expect(scale.length).toBe(7);
      const letters = new Set(scale.map((n) => n.charAt(0)));
      expect(letters.size).toBe(7);
      for (const letter of DIATONIC_LETTERS) {
        expect(letters.has(letter)).toBe(true);
      }
    }

    for (const tonic of MINOR_KEYS) {
      const scale = Key.minorKey(tonic).natural.scale;
      expect(scale.length).toBe(7);
      const letters = new Set(scale.map((n) => n.charAt(0)));
      expect(letters.size).toBe(7);
      for (const letter of DIATONIC_LETTERS) {
        expect(letters.has(letter)).toBe(true);
      }
    }
  });

  test('2. Исправление энгармонизма в Анализаторе выставляет точную причину (flat / sharp degree)', () => {
    const highG = getUkuleleTuningCases().at(0)?.strings ?? Array.of('G4', 'C4', 'E4', 'A4');
    const ukeStrings = highG as unknown as readonly [string, string, string, string];

    // В фа мажоре (F major) 4-я ступень должна писаться как Bb, а не A#
    const flatAnalysis = analyzeChordProgression('F A# C7 Dm', ukeStrings);
    expect(flatAnalysis.detectedKey).toBe('F major');
    const bbChord = flatAnalysis.chords.at(1);
    expect(bbChord?.normalizedSymbol).toBe('Bb');
    expect(bbChord?.wasRespelled).toBe(true);
    expect(bbChord?.respellReasonKey).toBe('respell_flat_degree');
  });

  test('3. Бейдж [обращение] учитывает разницу между High-G (re-entrant) и Low-G, а трезвучия не бывают [no-root]', () => {
    const highG = Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ];
    const lowG = Array.of('G3', 'C4', 'E4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ];
    const gShape = Array.of(0, 2, 3, 2) as unknown as readonly [number, number, number, number];

    // В High-G (G4-C4-E4-A4) аккорд G (0-2-3-2) имеет ноты G4, D4, G4, B4 -> самая низкая нота D4 -> [inversion]
    const highGBadges = inspectVoicingBadges('G', gShape, highG);
    expect(highGBadges.some((b) => b.key === 'inversion')).toBe(true);
    expect(highGBadges.some((b) => b.key === 'no-root')).toBe(false);

    // В Low-G (G3-C4-E4-A4) та же форма G (0-2-3-2) имеет бас G3 (тоника) -> без бейджа [inversion]
    const lowGBadges = inspectVoicingBadges('G', gShape, lowG);
    expect(lowGBadges.some((b) => b.key === 'inversion')).toBe(false);
    expect(lowGBadges.some((b) => b.key === 'no-root')).toBe(false);
  });

  test('4. Тритоновая замена (getHarmonicSubstitutions) для всех 12 доминантсептаккордов сохраняет общий тритон', () => {
    for (const rootObj of getChromaticRoots()) {
      const domSymbol = `${rootObj.id}7`;
      const subs = getHarmonicSubstitutions(domSymbol);
      const tritoneSub = subs.at(0) ?? '';
      expect(tritoneSub.endsWith('7')).toBe(true);

      const origChord = Chord.get(domSymbol);
      const subChord = Chord.get(tritoneSub);
      const origTonic = origChord.tonic ?? rootObj.id;
      const subTonic = subChord.tonic ?? 'C';

      // Расстояние между тониками должно быть ровно 6 полутонов (тритон)
      const dist = ((Note.chroma(subTonic) ?? 0) - (Note.chroma(origTonic) ?? 0) + 12) % 12;
      expect(dist).toBe(6);

      // 3-я и 7-я ступени исходного аккорда должны присутствовать в тритоновой замене
      const origThird = Note.chroma(origChord.notes.at(1) ?? '');
      const origSeventh = Note.chroma(origChord.notes.at(3) ?? '');
      const subChromas = new Set(
        subChord.notes.map((n) => Note.chroma(n)).filter((c): c is number => c !== undefined),
      );
      expect(origThird !== undefined && subChromas.has(origThird)).toBe(true);
      expect(origSeventh !== undefined && subChromas.has(origSeventh)).toBe(true);
    }
  });

  test('5. Вводный проходящий аккорд (suggestPassingChord) всегда находится ровно на 1 полутон ниже целевого', () => {
    for (const rootObj of getChromaticRoots()) {
      const passing = suggestPassingChord(`${rootObj.id}m7`);
      expect(passing).not.toBeNull();
      const passingTonic = Chord.get(passing ?? '').tonic ?? '';
      const targetChroma = Note.chroma(rootObj.id) ?? 0;
      const passingChroma = Note.chroma(passingTonic) ?? 0;

      // Разница вверх от проходящего до целевого = +1 полутон
      expect((targetChroma - passingChroma + 12) % 12).toBe(1);
    }
  });

  test('6. Учебные текстовые описания аккордов и интервалов корректны на русском и английском языках', () => {
    expect(describeChordFullName('Cm(maj7)', 'ru')).toContain('минорный большой септаккорд');
    expect(describeChordFullName('Cm(maj7)', 'en')).toContain('minor-major 7th');

    expect(describeChordFullName('Dm7b5', 'ru')).toContain('полууменьшённый септаккорд');
    expect(describeChordFullName('Dm7b5', 'en')).toContain('half-diminished 7th');

    expect(describeChordFullName('C/E', 'ru')).toContain('с басом Ми');
    expect(describeChordFullName('C/E', 'en')).toContain('over E');

    expect(describeIntervalLabel('3m', 'ru')).toContain('Малая терция');
    expect(describeIntervalLabel('3M', 'ru')).toContain('Большая терция');
    expect(describeIntervalLabel('5d', 'en').toLowerCase()).toContain('tritone');
  });

  test('7. Рекомендованные гаммы (soloScales) содержат все опорные звуки разбираемого аккорда', () => {
    const highG = Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ];
    const analysis = analyzeChordProgression('Cmaj7 Dm7 G7 Am7', highG);

    for (const item of analysis.chords) {
      const chordChromas = item.notes
        .map((n) => Note.chroma(n))
        .filter((c): c is number => c !== undefined);

      for (const scaleName of item.soloScales) {
        const tonic = Chord.get(item.normalizedSymbol).tonic ?? 'C';
        const scaleObj = Scale.get(`${tonic} ${scaleName}`);
        if (scaleObj.empty) continue;

        const scaleChromas = new Set(
          scaleObj.notes.map((n) => Note.chroma(n)).filter((c): c is number => c !== undefined),
        );
        for (const ch of chordChromas) {
          expect(scaleChromas.has(ch)).toBe(true);
        }
      }
    }
  });
});
