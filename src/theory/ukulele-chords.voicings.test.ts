import { describe, expect, test } from 'bun:test';
import { Chord, ChordType, Note } from '@tonaljs/tonal';
import {
  formatCompactChordSymbol,
  formatFullChordSymbol,
  getAllTonalChordSuffixes,
  getPlayableChordSuffixes,
  PRIMARY_CHORD_TYPES,
} from './chord-catalog';
import { generateChordVoicings } from './chord-generator';
import { buildMagicChordInstance, CHORD_MAGIC_PATTERNS } from './chord-magic-data';
import { findMagicShapesForChord } from './chord-magic-lookup';
import { detectUkuleleChordsDetailed } from './chord-namer';
import { describeChordFullName, findOneFingerNeighbors } from './chord-substitutions';
import { getChromaAtFret, getChromaticRoots } from './fretboard-math';
import { analyzeChordProgression } from './progression-analyzer';
import { collectSoundingChromas, getUkuleleTuningCases } from './test-helpers';
import { inspectVoicingBadges } from './voicing-badges';

const INSTRUMENT_HASH_PREFIX = 'heavy-ukulele-chords-';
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

describe(`${INSTRUMENT_HASH_PREFIX}voicings: Генератор аппликатур укулеле — теория и эргономика`, () => {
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

  test('5-звучный C#dim7(maj7) (o7M7): не теряет септиму 7M и уменьшённую септиму 6d, ставит форму с тоникой на 1-е место', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const allVoicings = generateChordVoicings('C#o7M7', highG, 12, { omissionMode: 'all' });
    expect(allVoicings.length).toBeGreaterThan(0);

    // 1. Первая аппликатура обязана содержать основной тон C# (форма 3-1-0-3: Bb, C#, E, C)
    const first = allVoicings.at(0);
    expect(first?.frets).toEqual(
      Array.of(3, 1, 0, 3) as unknown as readonly [number, number, number, number],
    );

    // 2. Ни одна из аппликатур не имеет права выбрасывать большую септиму (7M) или уменьшённую септиму (6d)
    for (const v of allVoicings) {
      const badges = inspectVoicingBadges('C#o7M7', v.frets, highG);
      expect(badges.some((b) => b.key === 'no-seventh')).toBe(false);
      expect(badges.some((b) => b.key === 'no-sixth')).toBe(false);
      expect(badges.some((b) => b.key === 'no-third')).toBe(false);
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

  test('Исчерпывающий аудит всех ~110+ типов аккордов Tonal × 12 тоник: приоритет тоники #1, сохранность характерных ступеней и форматирование', () => {
    const allSuffixes = getAllTonalChordSuffixes();
    expect(allSuffixes.length).toBeGreaterThan(90);

    // Проверяем ВСЕ строи (включая Baritone D-G-B-E, Low-G, D-tuning и Slack-Key), а не только стандартный профиль
    for (const tuning of UKULELE_TUNING_CASES) {
      for (const rootObj of getChromaticRoots()) {
        for (const suf of allSuffixes) {
          const symbol = suf === 'maj' ? rootObj.id : `${rootObj.id}${suf}`;

          // 1. Проверка чистоты форматирования заголовка и компактной подписи на диаграмме для ВСЕХ суффиксов Tonal
          const fullLabel = formatFullChordSymbol(symbol);
          const compactLabel = formatCompactChordSymbol(symbol);
          const rawTonalLeakPattern = /(?:o7M7|oM7|mb6M7|Mb5|m11A|mMaj|Madd|M#5)/;
          const bareMajorBeforeDigitPattern = /^[A-G](?:#|b)?M\d+/;

          expect(
            fullLabel,
            `Сырой суффикс Tonal в полном заголовке для ${symbol}: "${fullLabel}"`,
          ).not.toMatch(rawTonalLeakPattern);
          expect(
            fullLabel,
            `Неформатированное M<число> в полном заголовке для ${symbol}: "${fullLabel}"`,
          ).not.toMatch(bareMajorBeforeDigitPattern);

          expect(
            compactLabel,
            `Сырой суффикс Tonal в компактной подписи для ${symbol}: "${compactLabel}"`,
          ).not.toMatch(rawTonalLeakPattern);
          expect(
            compactLabel,
            `Неформатированное M<число> в компактной подписи для ${symbol}: "${compactLabel}"`,
          ).not.toMatch(bareMajorBeforeDigitPattern);
          expect(
            compactLabel,
            `Незаменённый символ уменьшённого аккорда 'o' в компактной подписи для ${symbol}: "${compactLabel}"`,
          ).not.toMatch(/^[A-G](?:#|b)?o(?=$|7|M7)/);

          const allVoicings = generateChordVoicings(symbol, tuning.strings, 12, {
            omissionMode: 'all',
          });
          if (allVoicings.length === 0) continue;

          // 2. Если существует хотя бы одна аппликатура с основным тоном (1P), она ОБЯЗАНА стоять на 1-м месте (#1)
          const hasAnyRootedVoicing = allVoicings.some(
            (v) =>
              !inspectVoicingBadges(symbol, v.frets, tuning.strings).some(
                (b) => b.key === 'no-root',
              ),
          );
          const firstVoicing = allVoicings.at(0);
          if (hasAnyRootedVoicing && firstVoicing) {
            const firstBadges = inspectVoicingBadges(symbol, firstVoicing.frets, tuning.strings);
            expect(
              firstBadges.some((b) => b.key === 'no-root'),
              `[${tuning.id}] ${symbol}: форма без основного тона [${firstVoicing.frets.join(' ')}] обогнала форму с тоникой на 1-м месте`,
            ).toBe(false);
          }

          // 3. Ни одна аппликатура в режиме 'all' не имеет права выбрасывать критические характерные ступени
          const normalizedForTonal = symbol
            .replace(/m\((?:maj7|M7)\)/g, 'mMaj7')
            .replace(/\(([^)]+)\)/g, '$1');
          const parsed = Chord.get(normalizedForTonal);
          const hasSecond = parsed.intervals.some((iv) => /^2/.test(iv));
          const hasThird = parsed.intervals.some((iv) => /^3/.test(iv));
          const hasFourth = parsed.intervals.some((iv) => /^4/.test(iv));
          const hasAlteredFifth = parsed.intervals.some((iv) => iv === '5d' || iv === '5A');
          const hasSixth = parsed.intervals.some((iv) => /^6/.test(iv));
          const hasSeventh = parsed.intervals.some((iv) => /^7/.test(iv));
          const hasNinth = parsed.intervals.some((iv) => /^9/.test(iv));
          const hasAlteredNinth = parsed.intervals.some((iv) => iv === '9m' || iv === '9A');
          const hasEleventh = parsed.intervals.some((iv) => /^11/.test(iv));
          const hasAlteredEleventh = parsed.intervals.includes('11A');
          const hasThirteenth = parsed.intervals.some((iv) => /^13/.test(iv));

          for (const v of allVoicings) {
            // 3а. Биомеханика и физическая играбельность аппликатуры
            const pressedFrets = v.frets.filter((f) => f > 0);
            if (pressedFrets.length > 0) {
              const span = Math.max(...pressedFrets) - Math.min(...pressedFrets);
              expect(
                span <= 3,
                `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] слишком широкая растяжка: ${span} ладов`,
              ).toBe(true);
              if (v.frets.includes(0)) {
                expect(
                  Math.max(...pressedFrets) <= 5,
                  `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] открытая струна с высоким ладом > 5`,
                ).toBe(true);
              }
            }
            if (v.barreFret !== null) {
              expect(
                v.frets.includes(0),
                `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] баррэ на ${v.barreFret} ладу конфликтует с открытой струной`,
              ).toBe(false);
            }
            expect(Math.max(...v.fingers) <= 4).toBe(true);

            // 3б. Сохранность характерных ступеней
            const badges = inspectVoicingBadges(symbol, v.frets, tuning.strings);
            if (hasSecond) {
              expect(
                badges.some((b) => b.key === 'no-second'),
                `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял 2-ю ступень (sus2)`,
              ).toBe(false);
            }
            if (hasThird) {
              expect(
                badges.some((b) => b.key === 'no-third'),
                `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял терцию`,
              ).toBe(false);
            }
            if (hasFourth) {
              expect(
                badges.some((b) => b.key === 'no-fourth'),
                `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял 4-ю ступень (sus4)`,
              ).toBe(false);
            }
            if (hasSixth) {
              expect(
                badges.some((b) => b.key === 'no-sixth'),
                `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял 6-ю ступень (6/m6/dim7)`,
              ).toBe(false);
            }
            if (hasSeventh) {
              expect(
                badges.some((b) => b.key === 'no-seventh'),
                `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял септиму`,
              ).toBe(false);
            }
            // В трезвучиях и 4-звучных аккордах альтерированная квинта (b5/#5) никогда не выбрасывается
            if (hasAlteredFifth && parsed.notes.length <= 4) {
              expect(
                badges.some((b) => b.key === 'no-fifth'),
                `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял альтерированную квинту (b5/#5)`,
              ).toBe(false);
            }
            // Любая ступень, явно названная в имени аккорда (9, 11, 13), НИКОГДА не имеет права выбрасываться
            const hasExplicitNinthName = /(?:maj9|m9|mMaj9|mM9|add9|69|6\/9|(?<![b#1])9)/.test(
              symbol,
            );
            const hasExplicitEleventhName = /(?:maj11|m11|mMaj11|mM11|add11|11)/.test(symbol);
            const hasExplicitThirteenthName = /(?:maj13|m13|mMaj13|mM13|add13|13)/.test(symbol);

            if (
              hasNinth &&
              (hasExplicitNinthName || hasAlteredNinth || (!hasEleventh && !hasThirteenth))
            ) {
              expect(
                badges.some((b) => b.key === 'no-ninth'),
                `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял характерную 9-ю ступень`,
              ).toBe(false);
            }
            if (hasEleventh && (hasExplicitEleventhName || hasAlteredEleventh || !hasThirteenth)) {
              expect(
                badges.some((b) => b.key === 'no-eleventh'),
                `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял характерную 11-ю ступень`,
              ).toBe(false);
            }
            if (hasThirteenth || hasExplicitThirteenthName) {
              expect(
                badges.some((b) => b.key === 'no-thirteenth'),
                `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял 13-ю ступень`,
              ).toBe(false);
            }
          }
        }
      }
    }
  });

  test('Строгие контракты режимов фильтров: standard, omit-fifth, rootless и muted-only', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const probeChords = Array.of('C', 'Cm7', 'G7', 'Fmaj7', 'Am9', 'D13', 'C#o7M7', 'Bm7b5');

    for (const sym of probeChords) {
      // standard: всегда есть тоника, нет глушения (-1)
      const std = generateChordVoicings(sym, highG, 12, { omissionMode: 'standard' });
      for (const v of std) {
        expect(v.frets.includes(-1)).toBe(false);
        const badges = inspectVoicingBadges(sym, v.frets, highG);
        expect(badges.some((b) => b.key === 'no-root')).toBe(false);
      }

      // omit-fifth: всегда есть тоника И обязательно отсутствует квинта
      const no5 = generateChordVoicings(sym, highG, 12, { omissionMode: 'omit-fifth' });
      for (const v of no5) {
        const badges = inspectVoicingBadges(sym, v.frets, highG);
        expect(badges.some((b) => b.key === 'no-root')).toBe(false);
        expect(badges.some((b) => b.key === 'no-fifth')).toBe(true);
      }

      // rootless: всегда отсутствует тоника
      const rootless = generateChordVoicings(sym, highG, 12, { omissionMode: 'rootless' });
      for (const v of rootless) {
        const badges = inspectVoicingBadges(sym, v.frets, highG);
        expect(badges.some((b) => b.key === 'no-root')).toBe(true);
      }

      // muted-only: хотя бы одна струна заглушена (-1)
      const muted = generateChordVoicings(sym, highG, 12, { omissionMode: 'muted-only' });
      for (const v of muted) {
        expect(v.frets.includes(-1)).toBe(true);
      }
    }
  });

  test('Слэш-аккорды (C/E, G/B, Am7/G, Fmaj7/C, Dm7/C): сохраняют заданный бас и корректно определяют обращение', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const slashCases = Array.of(
      { symbol: 'C/E', bass: 'E' },
      { symbol: 'G/B', bass: 'B' },
      { symbol: 'Am7/G', bass: 'G' },
      { symbol: 'Fmaj7/C', bass: 'C' },
      { symbol: 'Dm7/C', bass: 'C' },
    );

    for (const item of slashCases) {
      const voicings = generateChordVoicings(item.symbol, highG, 12, { omissionMode: 'standard' });
      expect(voicings.length).toBeGreaterThan(0);

      for (const v of voicings) {
        const soundingChromas = v.frets
          .map((fret, idx) => {
            if (fret < 0) return null;
            const openNote = highG[idx] ?? 'C4';
            const midi = (Note.midi(openNote) ?? 60) + fret;
            return Note.chroma(Note.fromMidi(midi)) ?? null;
          })
          .filter((c): c is number => c !== null);
        const bassChroma = Note.chroma(item.bass);
        expect(bassChroma).toBeDefined();
        if (bassChroma !== undefined) {
          expect(soundingChromas).toContain(bassChroma);
        }
      }
    }
  });

  test('Согласованность каталога getPlayableChordSuffixes: каждый суффикс в списке реально строится, а играбельные не теряются', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const playable = new Set(getPlayableChordSuffixes('C', highG));
    const allSuffixes = getAllTonalChordSuffixes();

    for (const suf of allSuffixes) {
      const symbol = suf === 'maj' ? 'C' : `C${suf}`;
      const voicings = generateChordVoicings(symbol, highG, 12, { omissionMode: 'all' });

      if (playable.has(suf)) {
        expect(
          voicings.length,
          `Суффикс "${suf}" попал в список доступных, но не дал ни одной аппликатуры для ${symbol}`,
        ).toBeGreaterThan(0);
      } else {
        expect(
          voicings.length,
          `Суффикс "${suf}" имеет ${voicings.length} аппликатур для ${symbol}, но скрыт из выпадающего списка`,
        ).toBe(0);
      }
    }
  });

  test('Round-trip (Генератор -> Обратный определитель): базовые и популярные аккорды узнаются обратно без энгармонических потерь', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const coreSuffixes = PRIMARY_CHORD_TYPES.map((t) => t.id);

    for (const rootObj of getChromaticRoots()) {
      for (const suf of coreSuffixes) {
        const symbol = suf === 'maj' ? rootObj.id : `${rootObj.id}${suf}`;
        const stdVoicings = generateChordVoicings(symbol, highG, 12, { omissionMode: 'standard' });
        const voicings =
          stdVoicings.length > 0
            ? stdVoicings
            : generateChordVoicings(symbol, highG, 12, {
                omissionMode: 'standard',
                allowMutedStrings: true,
              });
        const best = voicings.at(0);
        expect(best, `Нет ни одной аппликатуры для ${symbol}`).toBeDefined();
        if (!best) continue;

        const detected = detectUkuleleChordsDetailed(best.frets, highG);
        const allFound = Object.values(detected)
          .flat()
          .filter((item): item is string => typeof item === 'string');
        const targetParsed = Chord.get(symbol);
        const targetRootChroma = Note.chroma(targetParsed.tonic ?? rootObj.id);

        const isRecognized = allFound.some((cand) => {
          const baseCand = (cand.split('/').at(0) ?? cand).replace(/no5$/, '');
          const candParsed = Chord.get(baseCand);
          return (
            Note.chroma(candParsed.tonic ?? '') === targetRootChroma &&
            candParsed.aliases.some((al) => targetParsed.aliases.includes(al))
          );
        });

        expect(
          isRecognized,
          `Round-trip сбой: ${symbol} -> [${best.frets.join(' ')}] не распознан обратно (найдено: ${allFound.join(', ')})`,
        ).toBe(true);
      }
    }
  });

  test('Инвариант standard[0] === all[0], уникальность frets, монотонность score и полнота русских описаний для всех суффиксов', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const allSuffixes = getAllTonalChordSuffixes();

    for (const suf of allSuffixes) {
      const symbol = suf === 'maj' ? 'C' : `C${suf}`;

      // 1. Текстовое описание аккорда на русском и английском не должно быть пустым или содержать сырые коды
      const ruDesc = describeChordFullName(symbol, 'ru');
      const enDesc = describeChordFullName(symbol, 'en');
      expect(ruDesc.trim().length, `Пустое RU-описание для ${symbol}`).toBeGreaterThan(3);
      expect(enDesc.trim().length, `Пустое EN-описание для ${symbol}`).toBeGreaterThan(3);
      expect(ruDesc).not.toMatch(/undefined|null|o7M7|mb6M7|m11A/);

      const std = generateChordVoicings(symbol, highG, 12, { omissionMode: 'standard' });
      const all = generateChordVoicings(symbol, highG, 12, { omissionMode: 'all' });

      // 2. Если в 'standard' есть аппликатуры, лучшая форма (#1) в 'all' обязана совпадать со 'standard'
      if (std.length > 0 && all.length > 0) {
        expect(
          all.at(0)?.frets,
          `${symbol}: первая карточка прыгает при переключении Стандарт [${std.at(0)?.frets.join(' ')}] -> Все [${all.at(0)?.frets.join(' ')}]`,
        ).toEqual(std.at(0)?.frets);
      }

      // 3. Отсутствие дубликатов frets и строгая монотонность score
      const seenFrets = new Set<string>();
      for (let i = 0; i < all.length; i += 1) {
        const cur = all.at(i);
        if (!cur) continue;
        const key = cur.frets.join(',');
        expect(seenFrets.has(key), `${symbol}: дубликат аппликатуры [${key}]`).toBe(false);
        seenFrets.add(key);

        const next = all.at(i + 1);
        if (next) {
          expect(cur.score >= next.score, `${symbol}: нарушена сортировка score`).toBe(true);
        }
      }
    }
  });

  test('Режим с глушением (allowMutedStrings): в трезвучиях сохраняются все 3 ступени, без дублирования в ущерб квинте', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const triads = Array.of('C', 'Cm', 'Cdim', 'Caug', 'Csus2', 'Csus4');
    for (const sym of triads) {
      const withMuted = generateChordVoicings(sym, highG, 12, {
        omissionMode: 'standard',
        allowMutedStrings: true,
      });
      for (const v of withMuted) {
        const badges = inspectVoicingBadges(sym, v.frets, highG);
        expect(
          badges.some((b) => b.key === 'no-fifth'),
          `Трезвучие ${sym} [${v.frets.join(' ')}] с глушением потеряло квинту`,
        ).toBe(false);
      }
    }
  });

  test('Строгие правила гармонии: в 4-звучных аккордах с b5/#5 (m7b5, 7b5, 7#5) квинта не выбрасывается даже в режиме omit-fifth/all', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const alteredFifthFourNoteChords = Array.of('Cm7b5', 'C7b5', 'C7#5', 'Cmaj7#5', 'Cm7#5');
    for (const sym of alteredFifthFourNoteChords) {
      const all = generateChordVoicings(sym, highG, 12, { omissionMode: 'all' });
      expect(all.length).toBeGreaterThan(0);
      for (const v of all) {
        const badges = inspectVoicingBadges(sym, v.frets, highG);
        expect(
          badges.some((b) => b.key === 'no-fifth'),
          `${sym} [${v.frets.join(' ')}] выбросил альтерированную квинту и потерял свою функцию`,
        ).toBe(false);
      }
    }
  });

  test('Аккорды 6/9 (C69, Cm69): на 4 струнах выбрасывают только квинту (5P), сохраняя одновременно 1P, 3, 6M и 9M', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    for (const sym of Array.of('C69', 'Cm69')) {
      const std = generateChordVoicings(sym, highG, 12, { omissionMode: 'standard' });
      expect(std.length).toBeGreaterThan(0);
      const best = std.at(0);
      expect(best).toBeDefined();
      if (!best) continue;

      const badges = inspectVoicingBadges(sym, best.frets, highG);
      expect(badges.some((b) => b.key === 'no-root')).toBe(false);
      expect(badges.some((b) => b.key === 'no-third')).toBe(false);
      expect(badges.some((b) => b.key === 'no-sixth')).toBe(false);
      expect(badges.some((b) => b.key === 'no-ninth')).toBe(false);
      expect(badges.some((b) => b.key === 'no-fifth')).toBe(true);
    }
  });

  test('Guide tones (терция + септима): ни один септаккорд или надстроечный аккорд (7, 9, 11, 13) не теряет тритон/терцию/септиму', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const extendedChords = Array.of(
      'C7',
      'Cm7',
      'Cmaj7',
      'CmMaj7',
      'C9',
      'Cm9',
      'Cmaj9',
      'C7b9',
      'C7#9',
      'C11',
      'Cm11',
      'C7#11',
      'Cmaj7#11',
      'C13',
      'Cm13',
      'Cmaj13',
      'C13b9',
      'C13#9',
      'C13#11',
    );

    for (const sym of extendedChords) {
      const all = generateChordVoicings(sym, highG, 12, { omissionMode: 'all' });
      expect(all.length, `Нет аппликатур для ${sym}`).toBeGreaterThan(0);
      for (const v of all) {
        const badges = inspectVoicingBadges(sym, v.frets, highG);
        expect(
          badges.some((b) => b.key === 'no-third'),
          `${sym} [${v.frets.join(' ')}] потерял guide-tone терцию`,
        ).toBe(false);
        expect(
          badges.some((b) => b.key === 'no-seventh'),
          `${sym} [${v.frets.join(' ')}] потерял guide-tone септиму`,
        ).toBe(false);
      }
    }
  });

  test('Теория голосоведения (Voicing): широкое расположение (0 0 0 2) в Cmaj7 ценится выше тесного полутонового кластера (4 0 0 3)', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const cmaj7 = generateChordVoicings('Cmaj7', highG, 12, { omissionMode: 'standard' });
    const idxOpen = cmaj7.findIndex((v) => v.frets.join(',') === '0,0,0,2');
    const idxCluster = cmaj7.findIndex((v) => v.frets.join(',') === '4,0,0,3');

    expect(idxOpen).toBe(0);
    if (idxCluster !== -1) {
      expect(idxOpen < idxCluster).toBe(true);
    }
  });

  test('Симметричные аккорды (dim7 и aug): в обратном определителе присутствуют все энгармонические трактовки', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    // 2 3 2 3 = A4, Eb4, F#4, C5 -> симметричный dim7 (Cdim7 / Ebdim7 / F#dim7 / Adim7)
    const dimDetected = detectUkuleleChordsDetailed(
      Array.of(2, 3, 2, 3) as unknown as readonly [number, number, number, number],
      highG,
    );
    const dimAll = Object.values(dimDetected)
      .flat()
      .filter((item): item is string => typeof item === 'string');
    const dimChromas = new Set(
      dimAll
        .map((name) => Note.chroma(Chord.get(name.split('/').at(0) ?? name).tonic ?? ''))
        .filter((c): c is number => c !== undefined),
    );
    // Обратный определитель выдаёт минимум 3 симметричных трактовки уменьшённого септаккорда (включая басовую Ebdim7)
    expect(dimChromas.has(3)).toBe(true); // Eb / D# (басовая нота в High-G)
    expect(dimChromas.size).toBeGreaterThanOrEqual(3);

    // 1 0 0 3 = G#4, C4, E4, C5 -> симметричный aug (Caug / Eaug / G#aug)
    const augDetected = detectUkuleleChordsDetailed(
      Array.of(1, 0, 0, 3) as unknown as readonly [number, number, number, number],
      highG,
    );
    const augAll = Object.values(augDetected)
      .flat()
      .filter((item): item is string => typeof item === 'string');
    const augChromas = new Set(
      augAll
        .map((name) => Note.chroma(Chord.get(name.split('/').at(0) ?? name).tonic ?? ''))
        .filter((c): c is number => c !== undefined),
    );
    expect(augChromas.has(0)).toBe(true); // C
    expect(augChromas.has(4)).toBe(true); // E
    expect(augChromas.has(8)).toBe(true); // G# / Ab
  });

  test('Слэш-аккорды с басом-септимой и басом-ноной (C/Bb, Dm/C, F/G): сохраняют и бас, и характерную терцию/квинту основного аккорда', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const nonTriadBassCases = Array.of(
      { symbol: 'C/Bb', bassChroma: 10, thirdChroma: 4 },
      { symbol: 'Dm/C', bassChroma: 0, thirdChroma: 5 },
      { symbol: 'F/G', bassChroma: 7, thirdChroma: 9 },
    );

    for (const item of nonTriadBassCases) {
      const voicings = generateChordVoicings(item.symbol, highG, 12, { omissionMode: 'standard' });
      expect(voicings.length, `Нет аппликатур для ${item.symbol}`).toBeGreaterThan(0);

      for (const v of voicings) {
        const chromas = new Set(
          v.frets.map((fret, idx) => {
            const openNote = highG[idx] ?? 'C4';
            return Note.chroma(Note.fromMidi((Note.midi(openNote) ?? 60) + fret)) ?? -1;
          }),
        );
        expect(chromas.has(item.bassChroma)).toBe(true);
        expect(chromas.has(item.thirdChroma)).toBe(true);
      }
    }
  });

  test('Энгармонические диезные аккорды (D#quartal, G#quartal, A#quartal) присутствуют в каталоге и строят аппликатуры', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    for (const sharpRoot of Array.of('C#', 'D#', 'F#', 'G#', 'A#')) {
      const playable = getPlayableChordSuffixes(sharpRoot, highG, {
        omissionMode: 'all',
        allowMutedStrings: true,
      });
      expect(
        playable.includes('quartal'),
        `Суффикс 'quartal' отсутствует в getPlayableChordSuffixes для тоники ${sharpRoot}`,
      ).toBe(true);

      const voicings = generateChordVoicings(`${sharpRoot}quartal`, highG, 12, {
        omissionMode: 'standard',
        allowMutedStrings: true,
      });
      expect(
        voicings.length,
        `Нет аппликатур для ${sharpRoot}quartal в режиме standard`,
      ).toBeGreaterThan(0);
    }
  });

  test('Исчерпывающий поиск несоответствий: все аккорды из "В 1 сдвиг пальца" и ChordType.all() присутствуют в списке каталога', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const allCatalogSuffixes = new Set(getAllTonalChordSuffixes());
    const missingInCatalog: string[] = [];

    for (const entry of ChordType.all()) {
      const primaryAlias = entry.aliases.find((a) => a.trim().length > 0) ?? entry.name;
      if (primaryAlias && !allCatalogSuffixes.has(primaryAlias.trim())) {
        missingInCatalog.push(`${entry.name} (aliases: ${entry.aliases.join(', ')})`);
      }
    }
    expect(
      missingInCatalog,
      `Найдены типы аккордов Tonal, отсутствующие в getAllTonalChordSuffixes: ${missingInCatalog.join('; ')}`,
    ).toEqual([]);

    const brokenNeighbors: string[] = [];

    for (const rootObj of getChromaticRoots()) {
      for (const ct of PRIMARY_CHORD_TYPES) {
        const sym = ct.id === 'maj' ? rootObj.id : `${rootObj.id}${ct.id}`;
        const voicings = generateChordVoicings(sym, highG, 12, { omissionMode: 'standard' });
        const first = voicings.at(0);
        if (!first) continue;

        const neighbors = findOneFingerNeighbors(first.frets, highG, sym);
        for (const nb of neighbors) {
          const match = nb.symbol.match(/^([A-G][#b]?)(.*)$/);
          const nbRoot = match?.at(1) ?? 'C';
          const nbSuffix = match?.at(2) || 'maj';

          const playableForNeighborRoot = getPlayableChordSuffixes(nbRoot, highG, {
            omissionMode: 'all',
          });

          if (!playableForNeighborRoot.includes(nbSuffix)) {
            brokenNeighbors.push(
              `${sym} [${first.frets.join('')}] -> сосед ${nb.symbol} (${nb.frets.join('')}): суффикс "${nbSuffix}" отсутствует в списке для ${nbRoot}`,
            );
          }
        }
      }
    }

    expect(
      brokenNeighbors,
      `Найдены соседние аккорды, отсутствующие в выпадающем списке:\n${brokenNeighbors.join('\n')}`,
    ).toEqual([]);
  });

  test('Пользовательские (кастомные) строи: квинтовый (C3-G3-D4-A4), пониженный на полтона, открытый G и басовый', () => {
    const customTunings = Array.of(
      {
        name: 'Квинтовый (тенор-банджо / мандочелло)',
        strings: Array.of('C3', 'G3', 'D4', 'A4') as unknown as readonly [
          string,
          string,
          string,
          string,
        ],
      },
      {
        name: 'Пониженный на полтона (Eb tuning)',
        strings: Array.of('F#4', 'B3', 'D#4', 'G#4') as unknown as readonly [
          string,
          string,
          string,
          string,
        ],
      },
      {
        name: 'Открытый G (G-B-D-G)',
        strings: Array.of('G4', 'B3', 'D4', 'G4') as unknown as readonly [
          string,
          string,
          string,
          string,
        ],
      },
      {
        name: 'Бас-укулеле (E1-A1-D2-G2)',
        strings: Array.of('E1', 'A1', 'D2', 'G2') as unknown as readonly [
          string,
          string,
          string,
          string,
        ],
      },
    );

    const testChords = Array.of('C', 'Am', 'G7', 'Fmaj7', 'Dm7', 'C#o7M7');

    for (const custom of customTunings) {
      for (const sym of testChords) {
        const voicings = generateChordVoicings(sym, custom.strings, 12, {
          omissionMode: 'all',
          allowMutedStrings: true,
        });
        expect(
          voicings.length,
          `Кастомный строй "${custom.name}": не найдено ни одной аппликатуры для ${sym}`,
        ).toBeGreaterThan(0);

        for (const v of voicings) {
          const badges = inspectVoicingBadges(sym, v.frets, custom.strings);
          expect(badges.some((b) => b.key === 'no-third')).toBe(false);
          expect(badges.some((b) => b.key === 'no-seventh')).toBe(false);
        }
      }
    }
  });

  test('Слэш-аккорды: лучшая аппликатура (#1) действительно ставит указанную басовую ноту в самый нижний голос по MIDI-высоте', () => {
    const highG =
      UKULELE_TUNING_CASES.at(0)?.strings ??
      (Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [string, string, string, string]);

    const slashBassChecks = Array.of(
      { symbol: 'C/E', expectedBassChroma: 4 },
      { symbol: 'C/G', expectedBassChroma: 7 },
      { symbol: 'G/B', expectedBassChroma: 11 },
      { symbol: 'Am/E', expectedBassChroma: 4 },
    );

    for (const item of slashBassChecks) {
      const voicings = generateChordVoicings(item.symbol, highG, 12, { omissionMode: 'standard' });
      const best = voicings.at(0);
      expect(best, `Нет аппликатур для ${item.symbol}`).toBeDefined();
      if (!best) continue;

      const soundingMidis = best.frets
        .map((fret, idx) => (fret >= 0 ? (Note.midi(highG[idx] ?? 'C4') ?? 60) + fret : null))
        .filter((m): m is number => m !== null);

      const lowestMidi = Math.min(...soundingMidis);
      const lowestChroma = ((lowestMidi % 12) + 12) % 12;
      expect(
        lowestChroma,
        `${item.symbol}: в лучшей форме [${best.frets.join(' ')}] внизу звучит хрома ${lowestChroma}, а ожидался бас ${item.expectedBassChroma}`,
      ).toBe(item.expectedBassChroma);
    }
  });

  test('Квинтовые строи (CGDA и GDAE): полный аудит всех ~110+ суффиксов аккордов Tonal на соответствие теории музыки', () => {
    const fifthTunings = Array.of(
      {
        id: 'cgda',
        strings: Array.of('C3', 'G3', 'D4', 'A4') as unknown as readonly [
          string,
          string,
          string,
          string,
        ],
      },
      {
        id: 'gdae',
        strings: Array.of('G3', 'D4', 'A4', 'E5') as unknown as readonly [
          string,
          string,
          string,
          string,
        ],
      },
    );

    const allSuffixes = getAllTonalChordSuffixes();

    for (const tuning of fifthTunings) {
      let playableCount = 0;

      for (const suf of allSuffixes) {
        const symbol = suf === 'maj' ? 'C' : `C${suf}`;
        const voicings = generateChordVoicings(symbol, tuning.strings, 12, {
          omissionMode: 'all',
          allowMutedStrings: true,
        });

        if (voicings.length === 0) continue;
        playableCount += 1;

        // 1. При наличии формы с основным тоном она обязана быть на 1-м месте
        const hasRooted = voicings.some(
          (v) =>
            !inspectVoicingBadges(symbol, v.frets, tuning.strings).some((b) => b.key === 'no-root'),
        );
        const first = voicings.at(0);
        if (hasRooted && first) {
          expect(
            inspectVoicingBadges(symbol, first.frets, tuning.strings).some(
              (b) => b.key === 'no-root',
            ),
            `[${tuning.id}] ${symbol}: rootless-форма [${first.frets.join(' ')}] обогнала тонику на 1-м месте`,
          ).toBe(false);
        }

        // 2. Ни одна аппликатура не должна терять характерные ступени
        const normalized = symbol
          .replace(/m\((?:maj7|M7)\)/g, 'mMaj7')
          .replace(/\(([^)]+)\)/g, '$1');
        const parsed = Chord.get(normalized);
        const hasThird = parsed.intervals.some((iv) => /^3/.test(iv));
        const hasSeventh = parsed.intervals.some((iv) => /^7/.test(iv));
        const hasDimSixth = parsed.intervals.includes('6d');

        for (const v of voicings) {
          const badges = inspectVoicingBadges(symbol, v.frets, tuning.strings);
          if (hasThird) {
            expect(
              badges.some((b) => b.key === 'no-third'),
              `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял терцию`,
            ).toBe(false);
          }
          if (hasSeventh) {
            expect(
              badges.some((b) => b.key === 'no-seventh'),
              `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял септиму`,
            ).toBe(false);
          }
          if (hasDimSixth) {
            expect(
              badges.some((b) => b.key === 'no-sixth'),
              `[${tuning.id}] ${symbol} [${v.frets.join(' ')}] потерял уменьшённую септиму (6d)`,
            ).toBe(false);
          }
        }
      }

      // В квинтовом строе с адаптивной растяжкой (4 лада) должно строиться подавляющее большинство суффиксов (> 85%)
      expect(playableCount).toBeGreaterThan(Math.floor(allSuffixes.length * 0.85));
    }
  });
});
