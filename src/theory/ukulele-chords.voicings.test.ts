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

/**
 * Проверяет, что аппликатура использует максимум уникальных высот без бесполезного дублирования.
 */
function assertDistinctVoicingDensity(
  symbol: string,
  frets: readonly [number, number, number, number],
  tuningStrings: readonly [string, string, string, string],
  targetNoteCount: number,
): void {
  const soundingStringsCount = frets.filter((f) => f >= 0).length;
  const actualChromas = collectSoundingChromas(frets, tuningStrings);
  const expectedMinDistinct = Math.min(soundingStringsCount, targetNoteCount);
  expect(
    actualChromas.size,
    `${symbol} [${frets.join(' ')}] должен содержать ${expectedMinDistinct} разных нот`,
  ).toBeGreaterThanOrEqual(expectedMinDistinct);
}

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
            expect(v.score).toBeLessThanOrEqual(prevScore);
            prevScore = v.score;

            const pressed = v.frets.filter((f) => f > 0);
            if (pressed.length > 0) {
              expect(Math.max(...pressed) - Math.min(...pressed)).toBeLessThanOrEqual(3);
            }

            assertDistinctVoicingDensity(symbol, v.frets, tuning.strings, allowedChromas.size);

            const actualChromas = collectSoundingChromas(v.frets, tuning.strings);
            for (const ch of actualChromas) {
              expect(allowedChromas.has(ch)).toBe(true);
            }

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

    test(`Строй "${tuning.id}": голосоведение (Voice Leading) подбирает плавные переходы`, () => {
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
          const maxDelta = tuning.id === 'd-tuning' || tuning.id === 'baritone' ? 12 : 8;
          expect(totalFretDelta).toBeLessThanOrEqual(maxDelta);
        }
      }
    });

    test(`Строй "${tuning.id}": все 9 базовых форм CHORD_MAGIC_PATTERNS имеют верную опорную струну`, () => {
      if (tuning.id === 'custom-open-d') return;

      for (const pattern of CHORD_MAGIC_PATTERNS) {
        for (const shift of Array.of(0, 2, 5)) {
          const instance = buildMagicChordInstance(pattern, shift, tuning.strings);
          const parsed = Chord.get(instance.symbol);
          expect(parsed.empty).toBe(false);

          const openAnchor = tuning.strings.at(pattern.anchorStringIndex) ?? 'G4';
          const anchorChroma = getChromaAtFret(openAnchor, instance.anchorFret);
          const tonicChroma = parsed.tonic ? (Note.chroma(parsed.tonic) ?? -1) : -1;
          expect(anchorChroma).toBe(tonicChroma);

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

  test('Расширенные аккорды (E9, Cmaj9, Am9, add9, 11, 13, 69): строгий приоритет характерных ступеней', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    // 1. Кейс E9 со скриншота: первой аппликатурой в Standard идёт 7-6-4-7 (D5, F#4, G#4, E5 — все 4 ключевые ноты E9)
    const e9Std = generateChordVoicings('E9', highG, 12, { omissionMode: 'standard' });
    expect(e9Std.length).toBeGreaterThan(0);
    expect(e9Std.at(0)?.frets).toEqual(
      Array.of(7, 6, 4, 7) as unknown as readonly [number, number, number, number],
    );

    for (const v of e9Std) {
      const badges = inspectVoicingBadges('E9', v.frets, highG);
      // В режиме Standard для E9 допускается выброс ТОЛЬКО квинты, но никогда 9-й, 3-й, 7-й или тоники
      expect(badges.some((b) => b.key === 'no-ninth')).toBe(false);
      expect(badges.some((b) => b.key === 'no-third')).toBe(false);
      expect(badges.some((b) => b.key === 'no-seventh')).toBe(false);
      expect(badges.some((b) => b.key === 'no-root')).toBe(false);
    }

    // 2. В режиме Rootless для E9 находится джазовая аппликатура 1-2-2-2 (G#4, D4, F#4, B4 — 3, 7, 9, 5 без тоники)
    const e9Rootless = generateChordVoicings('E9', highG, 12, { omissionMode: 'rootless' });
    expect(
      e9Rootless.some((v) => v.frets.join('-') === '1-2-2-2'),
      'Для E9 в режиме rootless должна находиться форма 1-2-2-2 (G# D F# B)',
    ).toBe(true);

    // 3. Проверка по всем 12 тоникам: нонаккорды сохраняют 9-ю, 11-е — 11-ю, 13-е — 13-ю ступень
    const extCases = Array.of(
      { suffix: '9', forbiddenBadge: 'no-ninth' as const },
      { suffix: 'maj9', forbiddenBadge: 'no-ninth' as const },
      { suffix: 'm9', forbiddenBadge: 'no-ninth' as const },
      { suffix: 'add9', forbiddenBadge: 'no-ninth' as const },
      { suffix: '69', forbiddenBadge: 'no-ninth' as const },
      { suffix: '11', forbiddenBadge: 'no-eleventh' as const },
      { suffix: '13', forbiddenBadge: 'no-thirteenth' as const },
    );

    for (const rootObj of getChromaticRoots()) {
      for (const ec of extCases) {
        const sym = `${rootObj.id}${ec.suffix}`;
        const list = generateChordVoicings(sym, highG, 12, { omissionMode: 'standard' });
        for (const v of list) {
          const badges = inspectVoicingBadges(sym, v.frets, highG);
          expect(
            badges.some((b) => b.key === ec.forbiddenBadge),
            `${sym} [${v.frets.join(' ')}] не должен терять ${ec.forbiddenBadge}`,
          ).toBe(false);
        }
      }
    }

    // 4. Режим с глушением (muted-only) для 4-звучных аккордов даёт 3 разные ноты без дублирования
    const mutedCmaj7 = generateChordVoicings('Cmaj7', highG, 12, { omissionMode: 'muted-only' });
    expect(mutedCmaj7.length).toBeGreaterThan(0);
    for (const v of mutedCmaj7) {
      expect(collectSoundingChromas(v.frets, highG).size).toBe(3);
    }
  });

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
