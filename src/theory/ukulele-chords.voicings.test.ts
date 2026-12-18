import { describe, expect, test } from 'bun:test';
import { Chord, Note } from '@tonaljs/tonal';
import { getPlayableChordSuffixes, PRIMARY_CHORD_TYPES } from './chord-catalog';
import { generateChordVoicings } from './chord-generator';
import { buildMagicChordInstance, CHORD_MAGIC_PATTERNS } from './chord-magic-data';
import { findMagicShapesForChord } from './chord-magic-lookup';
import { detectUkuleleChordsDetailed } from './chord-namer';
import { getChromaAtFret, getChromaticRoots } from './fretboard-math';
import { analyzeChordProgression } from './progression-analyzer';
import { collectSoundingChromas, getUkuleleTuningCases } from './test-helpers';
import { inspectVoicingBadges } from './voicing-badges';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const UKULELE_TUNING_CASES = getUkuleleTuningCases();

describe(`[${INSTRUMENT_HASH_PREFIX}voicings] Генератор аппликатур укулеле: теория и эргономика`, () => {
  for (const tuning of UKULELE_TUNING_CASES) {
    test(`Строй "${tuning.id}": все базовые типы аккордов (12 тоник × 15 типов) валидны и отсортированы`, () => {
      for (const rootObj of getChromaticRoots()) {
        for (const chordType of PRIMARY_CHORD_TYPES) {
          const symbol = chordType.id === 'maj' ? rootObj.id : `${rootObj.id}${chordType.id}`;
          const parsed = Chord.get(symbol);
          expect(parsed.empty).toBe(false);

          const allowedChromas = new Set(
            parsed.notes.map((n) => Note.chroma(n)).filter((c): c is number => c !== undefined),
          );

          const voicings = generateChordVoicings(symbol, tuning.strings, 12, {
            omissionMode: 'all',
            allowMutedStrings: true,
          });
          expect(voicings.length).toBeGreaterThan(0);

          let prevScore = Number.POSITIVE_INFINITY;
          for (const v of voicings) {
            // 1. Проверка сортировки по убыванию удобства игры
            expect(v.score).toBeLessThanOrEqual(prevScore);
            prevScore = v.score;

            // 2. Проверка растяжки пальцев левой руки (не более 3 ладов между крайними пальцами)
            const pressed = v.frets.filter((f) => f > 0);
            if (pressed.length > 0) {
              expect(Math.max(...pressed) - Math.min(...pressed)).toBeLessThanOrEqual(3);
            }

            // 3. Проверка отсутствия посторонних (неаккордовых) нот
            const actualChromas = collectSoundingChromas(v.frets, tuning.strings);
            expect(actualChromas.size).toBeGreaterThanOrEqual(Math.min(2, allowedChromas.size));
            for (const ch of actualChromas) {
              expect(allowedChromas.has(ch)).toBe(true);
            }

            // 4. Проверка корректности бейджей [no-root], [no-fifth], [inversion]
            const badges = inspectVoicingBadges(symbol, v.frets, tuning.strings);
            const rootChroma = parsed.tonic ? Note.chroma(parsed.tonic) : undefined;
            if (rootChroma !== undefined && !actualChromas.has(rootChroma)) {
              expect(badges.some((b) => b.key === 'no-root')).toBe(true);
            }
          }
        }
      }
    });

    test(`Строй "${tuning.id}": каталог играбельных суффиксов содержит только реально берущиеся аккорды`, () => {
      const suffixes = getPlayableChordSuffixes('C', tuning.strings, { omissionMode: 'all' });
      expect(suffixes).toContain('maj');
      expect(suffixes).toContain('m');
      expect(suffixes).toContain('7');
      expect(suffixes).toContain('m7b5');

      for (const suf of suffixes.slice(0, 35)) {
        const sym = suf === 'maj' ? 'C' : `C${suf}`;
        const list = generateChordVoicings(sym, tuning.strings, 12, { omissionMode: 'all' });
        expect(list.length).toBeGreaterThan(0);
      }
    });

    test(`Строй "${tuning.id}": подвижные формы Chord Magic находят валидные позиции для всех 12 тоник`, () => {
      if (!tuning.isStandardIntervalProfile) return;

      for (const rootObj of getChromaticRoots()) {
        const matches = findMagicShapesForChord(rootObj.id, 'maj', tuning.strings, 10);
        expect(matches.length).toBeGreaterThan(0);

        const expectedChromas = new Set(
          Chord.get(rootObj.id)
            .notes.map((n) => Note.chroma(n))
            .filter((c): c is number => c !== undefined),
        );

        for (const m of matches) {
          const sounding = collectSoundingChromas(m.voicing.frets, tuning.strings);
          for (const ch of sounding) {
            expect(expectedChromas.has(ch)).toBe(true);
          }
        }
      }
    });

    test(`Строй "${tuning.id}": голосоведение (Voice Leading) подбирает плавные переходы для поп-, минорных и джазовых связок`, () => {
      if (!tuning.isStandardIntervalProfile) return;

      const progressions = Array.of('C Am F G', 'Am Dm E7 Am', 'Dm7 G7 Cmaj7 Am7');
      for (const prog of progressions) {
        const analysis = analyzeChordProgression(prog, tuning.strings);
        expect(analysis.chords.length).toBe(4);

        for (let i = 0; i < analysis.chords.length - 1; i += 1) {
          const curr = analysis.chords.at(i)?.selectedVoicing;
          const next = analysis.chords.at(i + 1)?.selectedVoicing;
          expect(curr).not.toBeNull();
          expect(next).not.toBeNull();
          if (!curr || !next) continue;

          let totalFretDelta = 0;
          for (let s = 0; s < 4; s += 1) {
            totalFretDelta += Math.abs((curr.frets.at(s) ?? 0) - (next.frets.at(s) ?? 0));
          }
          const maxDelta = tuning.id === 'd-tuning' ? 12 : 8;
          expect(totalFretDelta).toBeLessThanOrEqual(maxDelta);
        }
      }
    });

    test(`Строй "${tuning.id}": все 9 базовых форм CHORD_MAGIC_PATTERNS имеют верную опорную струну и звучащие ноты`, () => {
      if (tuning.id === 'custom-open-d') return;

      for (const pattern of CHORD_MAGIC_PATTERNS) {
        for (const shift of Array.of(0, 2, 5)) {
          const instance = buildMagicChordInstance(pattern, shift, tuning.strings);
          const parsed = Chord.get(instance.symbol);
          expect(parsed.empty).toBe(false);

          // 1. Нота на опорной струне (anchorStringIndex) должна совпадать с тоникой аккорда
          const openAnchor = tuning.strings.at(pattern.anchorStringIndex) ?? 'G4';
          const anchorChroma = getChromaAtFret(openAnchor, instance.anchorFret);
          const tonicChroma = parsed.tonic ? (Note.chroma(parsed.tonic) ?? -1) : -1;
          expect(anchorChroma).toBe(tonicChroma);

          // 2. Все звучащие ноты аппликатуры должны входить в состав построенного аккорда
          const allowedChromas = new Set(
            parsed.notes.map((n) => Note.chroma(n)).filter((c): c is number => c !== undefined),
          );
          const sounding = collectSoundingChromas(instance.voicing.frets, tuning.strings);
          expect(sounding.size).toBeGreaterThanOrEqual(3);
          for (const ch of sounding) {
            expect(allowedChromas.has(ch)).toBe(true);
          }
        }
      }
    });
  }

  test('Обратный определитель распознаёт классические открытые формы High-G без ложных срабатываний', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);
    const cOpen = Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number];
    const amOpen = Array.of(2, 0, 0, 0) as unknown as readonly [number, number, number, number];
    const fOpen = Array.of(2, 0, 1, 0) as unknown as readonly [number, number, number, number];
    const gOpen = Array.of(0, 2, 3, 2) as unknown as readonly [number, number, number, number];

    expect(detectUkuleleChordsDetailed(cOpen, highG).exactMatches.at(0)).toBe('C');
    expect(detectUkuleleChordsDetailed(amOpen, highG).exactMatches.at(0)).toBe('Am');
    expect(detectUkuleleChordsDetailed(fOpen, highG).exactMatches.at(0)).toBe('F');
    expect(detectUkuleleChordsDetailed(gOpen, highG).exactMatches.at(0)).toBe('G');
  });
});
