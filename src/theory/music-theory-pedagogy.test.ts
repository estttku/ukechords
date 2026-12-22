import { describe, expect, test } from 'bun:test';
import { Chord, ChordType, Key, Note, Scale } from '@tonaljs/tonal';
import { formatChordSuffixDisplay, getPlayableChordSuffixes } from './chord-catalog';
import { generateChordVoicings } from './chord-generator';
import { detectUkuleleChordsDetailed } from './chord-namer';
import {
  applyCapoToChord,
  describeChordFullName,
  describeIntervalLabel,
  getHarmonicSubstitutions,
  suggestPassingChord,
} from './chord-substitutions';
import { getChromaAtFret, getChromaticRoots, getNoteMidiCached } from './fretboard-math';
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
    expect(describeChordFullName('Cm(maj7)', 'ru')).toContain('минорно-мажорный септаккорд');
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

  test('8. Полный аудит всех суффиксов и интервалов каталога: без коллизий, сырых кодов и ошибок', () => {
    const highG = Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ];
    const playableSuffixes = getPlayableChordSuffixes('C', highG, { omissionMode: 'all' });
    expect(playableSuffixes.length).toBeGreaterThan(50);

    const seenDescriptionsRu = new Map<string, string>();
    const seenDescriptionsEn = new Map<string, string>();

    const knownAliasPairs = new Set(
      Array.of(
        'mMaj7|mM7',
        'mMaj9|mM9',
        'mMaj7b6|mb6M7',
        'sus24|sus42',
        'maj7|M7',
        'maj9|M9',
        'maj11|M11',
        'maj|M',
        'maj13|M13',
        '6|M6',
        '7alt|alt7',
      ),
    );

    for (const suf of playableSuffixes) {
      const symbol = suf === 'maj' ? 'C' : `C${suf}`;
      const descRu = describeChordFullName(symbol, 'ru');
      const descEn = describeChordFullName(symbol, 'en');
      const displayLabel = formatChordSuffixDisplay(suf);

      expect(displayLabel).not.toMatch(/^(?:mMaj|mM\d|oM7|o7M7|Mb5|M\d|M$|Madd|M#5)/);

      if (/^(?:mMaj|mM\d|mb6M7)/.test(suf)) {
        expect(descRu, `${symbol} должен быть минорно-мажорным`).toContain('минорно-мажорный');
        expect(descEn, `${symbol} must be minor-major`).toContain('minor-major');
      }

      const prevRu = seenDescriptionsRu.get(descRu);
      if (prevRu && prevRu !== suf) {
        const pairKey1 = `${prevRu}|${suf}`;
        const pairKey2 = `${suf}|${prevRu}`;
        expect(
          knownAliasPairs.has(pairKey1) || knownAliasPairs.has(pairKey2),
          `Коллизия русского описания "${descRu}" между суффиксами "${prevRu}" и "${suf}"`,
        ).toBe(true);
      }
      seenDescriptionsRu.set(descRu, suf);

      const prevEn = seenDescriptionsEn.get(descEn);
      if (prevEn && prevEn !== suf) {
        const pairKey1 = `${prevEn}|${suf}`;
        const pairKey2 = `${suf}|${prevEn}`;
        expect(
          knownAliasPairs.has(pairKey1) || knownAliasPairs.has(pairKey2),
          `Коллизия английского описания "${descEn}" между суффиксами "${prevEn}" и "${suf}"`,
        ).toBe(true);
      }
      seenDescriptionsEn.set(descEn, suf);
    }

    const allIntervals = new Set<string>();
    for (const ct of ChordType.all()) {
      for (const iv of ct.intervals) {
        allIntervals.add(iv);
      }
    }

    for (const iv of allIntervals) {
      const labelRu = describeIntervalLabel(iv, 'ru');
      const labelEn = describeIntervalLabel(iv, 'en');
      expect(labelRu, `Интервал ${iv} не переведён на русский`).not.toBe(iv);
      expect(labelEn, `Интервал ${iv} не переведён на английский`).not.toBe(iv);
    }
  });

  test('9. Стресс-аудит: все суффиксы ChordType.all(), 12 тоник, слэш-аккорды и чистота текста без неразобранных хвостов', () => {
    const allTonalTypes = ChordType.all();
    expect(allTonalTypes.length).toBeGreaterThan(100);

    for (const ct of allTonalTypes) {
      const rawSuffix = ct.aliases.at(0) ?? ct.name;
      if (!rawSuffix) continue;

      const symbol = rawSuffix === 'maj' ? 'C' : `C${rawSuffix}`;
      const descRu = describeChordFullName(symbol, 'ru');
      const descEn = describeChordFullName(symbol, 'en');
      const displayLabel = formatChordSuffixDisplay(rawSuffix);

      // 1. В русском описании не должно оставаться сырых латинских символов вне разрешённых скобок
      const ruWithoutParens = descRu.replace(/\([^)]*\)/g, '');
      expect(
        ruWithoutParens,
        `Неразобранный латинский хвост в русском описании для ${symbol}: "${descRu}"`,
      ).not.toMatch(/[A-Za-z]/);

      // 2. Нет дублирующихся слов подряд
      expect(descRu, `Повтор слов в "${descRu}"`).not.toMatch(/(\b[а-яё]{4,}\b)\s+\1/i);
      expect(descEn, `Duplicate words in "${descEn}"`).not.toMatch(/(\b[a-z]{4,}\b)\s+\1/i);

      // 3. Отображаемая метка отформатирована без внутренних кодов Tonal
      expect(displayLabel).not.toMatch(/^(?:mMaj|mM\d|oM7|o7M7|Mb5|M\d|M$|Madd|M#5)/);
    }

    // 4. Проверка всех 12 тоник (диезных и бемольных)
    const rootCases = Array.of(
      { root: 'C', ru: 'До ' },
      { root: 'C#', ru: 'До♯ ' },
      { root: 'Db', ru: 'Ре♭ ' },
      { root: 'D', ru: 'Ре ' },
      { root: 'Eb', ru: 'Ми♭ ' },
      { root: 'E', ru: 'Ми ' },
      { root: 'F', ru: 'Фа ' },
      { root: 'F#', ru: 'Фа♯ ' },
      { root: 'Gb', ru: 'Соль♭ ' },
      { root: 'G', ru: 'Соль ' },
      { root: 'Ab', ru: 'Ля♭ ' },
      { root: 'A', ru: 'Ля ' },
      { root: 'Bb', ru: 'Си♭ ' },
      { root: 'B', ru: 'Си ' },
    );

    for (const rc of rootCases) {
      const ruName = describeChordFullName(`${rc.root}m7`, 'ru');
      const enName = describeChordFullName(`${rc.root}m7`, 'en');
      const expectedEnRoot = rc.root.replace('#', '♯').replace('b', '♭');
      expect(ruName.startsWith(rc.ru), `${rc.root}m7 -> "${ruName}"`).toBe(true);
      expect(enName.startsWith(`${expectedEnRoot} `), `${rc.root}m7 -> "${enName}"`).toBe(true);
    }

    // 5. Проверка слэш-аккордов с диезами и бемолями в басу и суффиксе
    const slashCases = Array.of(
      { symbol: 'C/E', ruPart: 'с басом Ми', enPart: 'over E' },
      { symbol: 'F#m7/C#', ruPart: 'с басом До♯', enPart: 'over C♯' },
      { symbol: 'Bbmaj7/D', ruPart: 'с басом Ре', enPart: 'over D' },
      { symbol: 'Ab7/Eb', ruPart: 'с басом Ми♭', enPart: 'over E♭' },
    );

    for (const sc of slashCases) {
      const ruSlash = describeChordFullName(sc.symbol, 'ru');
      const enSlash = describeChordFullName(sc.symbol, 'en');
      expect(ruSlash).toContain(sc.ruPart);
      expect(enSlash).toContain(sc.enPart);
      expect(ruSlash.replace(/\([^)]*\)/g, '')).not.toMatch(/[A-Za-z]/);
    }
  });

  test('10. Сквозной аудит: Round-trip распознавание, энгармонизм, бейджи режимов и защита от невалидного ввода', () => {
    const highG = Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ];

    // 1. Round-trip: аппликатуры полных 4-звучных аккордов распознаются обратным определителем
    const roundTripChords = Array.of(
      'C',
      'Am',
      'F',
      'G',
      'Cmaj7',
      'Am7',
      'Dm7',
      'G7',
      'Cm7b5',
      'C6',
    );
    for (const sym of roundTripChords) {
      const voicings = generateChordVoicings(sym, highG, 12, { omissionMode: 'standard' });
      expect(voicings.length).toBeGreaterThan(0);

      const topVoicing = voicings.at(0);
      expect(topVoicing).toBeDefined();
      if (!topVoicing) continue;

      const detected = detectUkuleleChordsDetailed(topVoicing.frets, highG);
      const allDetected = detected.exactMatches;
      const isMatched = allDetected.some((item) => item === sym || item.startsWith(`${sym}/`));
      expect(
        isMatched,
        `Аппликатура [${topVoicing.frets.join(' ')}] для ${sym} не распозналась обратно (найдено: ${allDetected.join(', ')})`,
      ).toBe(true);
    }

    // 2. Согласованность режимов фильтрации (omit-fifth, rootless, muted-only) и бейджей
    const c9OmitFifth = generateChordVoicings('C9', highG, 12, { omissionMode: 'omit-fifth' });
    expect(c9OmitFifth.length).toBeGreaterThan(0);
    for (const v of c9OmitFifth) {
      const badges = inspectVoicingBadges('C9', v.frets, highG);
      expect(badges.some((b) => b.key === 'no-fifth')).toBe(true);
      expect(badges.some((b) => b.key === 'no-root')).toBe(false);
    }

    const c9Rootless = generateChordVoicings('C9', highG, 12, { omissionMode: 'rootless' });
    expect(c9Rootless.length).toBeGreaterThan(0);
    for (const v of c9Rootless) {
      const badges = inspectVoicingBadges('C9', v.frets, highG);
      expect(badges.some((b) => b.key === 'no-root')).toBe(true);
      const soundingChromas = v.frets
        .map((f, idx) => (f >= 0 ? getChromaAtFret(highG.at(idx) ?? 'G4', f) : -1))
        .filter((c) => c >= 0);
      expect(soundingChromas).not.toContain(0);
    }

    // 3. Энгармоническая эквивалентность: C#m7 === Dbm7, F#7 === Gb7, Bbmaj7 === A#maj7
    const enharmonicPairs = Array.of(
      Array.of('C#m7', 'Dbm7'),
      Array.of('F#7', 'Gb7'),
      Array.of('Bbmaj7', 'A#maj7'),
      Array.of('Eb9', 'D#9'),
      Array.of('Abm6', 'G#m6'),
    );

    for (const pair of enharmonicPairs) {
      const first = pair.at(0) ?? '';
      const second = pair.at(1) ?? '';
      const v1 = generateChordVoicings(first, highG, 12, { omissionMode: 'standard' }).map((v) =>
        v.frets.join('-'),
      );
      const v2 = generateChordVoicings(second, highG, 12, { omissionMode: 'standard' }).map((v) =>
        v.frets.join('-'),
      );
      expect(v1.length).toBeGreaterThan(0);
      expect(
        v1,
        `Энгармонические аккорды ${first} и ${second} должны давать одинаковые формы`,
      ).toEqual(v2);
    }

    // 4. Защита от некорректного или граничного ввода (не должно быть падений)
    const invalidInputs = Array.of(
      '',
      '   ',
      'H7',
      'Xmaj9',
      'C/',
      '/G',
      'C/Z',
      'C/E/G',
      '???',
      '123',
    );
    for (const bad of invalidInputs) {
      expect(() => generateChordVoicings(bad, highG)).not.toThrow();
      expect(generateChordVoicings(bad, highG)).toEqual([]);
      expect(() => describeChordFullName(bad, 'ru')).not.toThrow();
      expect(() => describeChordFullName(bad, 'en')).not.toThrow();
    }
  });

  test('11. Углублённый аудит: слэш-аккорды, симметричные аккорды, биомеханика пальцев и Low-G vs High-G', () => {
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

    // 1. Слэш-аккорды: басовая нота обязана присутствовать в каждой аппликатуре
    const slashChords = Array.of('C/E', 'C/G', 'C/B', 'Am/G', 'Dm7/C', 'G7/F', 'F/A');
    for (const slashSym of slashChords) {
      const bassNote = slashSym.split('/').at(1) ?? '';
      const bassChroma = Note.chroma(bassNote);
      expect(bassChroma).toBeDefined();

      const voicings = generateChordVoicings(slashSym, highG, 12, { omissionMode: 'all' });
      expect(voicings.length, `Для ${slashSym} должны находиться аппликатуры`).toBeGreaterThan(0);

      for (const v of voicings) {
        const presentChromas = v.frets
          .map((f, idx) => (f >= 0 ? getChromaAtFret(highG.at(idx) ?? 'G4', f) : -1))
          .filter((c) => c >= 0);
        expect(
          presentChromas,
          `Аппликатура [${v.frets.join(' ')}] для ${slashSym} обязана содержать бас ${bassNote}`,
        ).toContain(bassChroma);
      }
    }

    // 2. Биомеханика пальцев и баррэ: строгая валидность номеров пальцев (0..4)
    const testSymbols = Array.of('C', 'Fm', 'Bb', 'Bm7', 'E9', 'Cmaj7#9#11', 'F#m7b5', 'Ab13');
    for (const sym of testSymbols) {
      const voicings = generateChordVoicings(sym, highG, 12, {
        omissionMode: 'all',
        allowMutedStrings: true,
      });
      for (const v of voicings) {
        for (let s = 0; s < 4; s += 1) {
          const fret = v.frets.at(s) ?? 0;
          const finger = v.fingers.at(s) ?? 0;
          if (fret <= 0) {
            expect(finger, `Открытая/заглушенная струна не требует пальца (${sym})`).toBe(0);
          } else {
            expect(finger).toBeGreaterThanOrEqual(1);
            expect(finger).toBeLessThanOrEqual(4);
            if (v.barreFret !== null && fret === v.barreFret) {
              expect(finger, `На ладу баррэ должен стоять 1-й палец (${sym})`).toBe(1);
            }
          }
        }
      }
    }

    // 3. Симметричные аккорды: Cdim7, Ebdim7, Gbdim7, Adim7 используют одни и те же 4 высоты
    const dim7Group = Array.of('Cdim7', 'Ebdim7', 'Gbdim7', 'Adim7');
    const dim7FretSets = dim7Group.map((sym) =>
      generateChordVoicings(sym, highG, 12, { omissionMode: 'standard' })
        .map((v) => v.frets.join('-'))
        .sort(),
    );
    for (let i = 1; i < dim7FretSets.length; i += 1) {
      expect(dim7FretSets.at(i)).toEqual(dim7FretSets.at(0));
    }

    // 4. Учёт реентерабельности High-G vs Low-G для открытого C (0 0 0 3)
    const cOpen = Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number];
    const highGMidis = cOpen.map((f, idx) => getNoteMidiCached(highG.at(idx) ?? 'G4') + f);
    const lowGMidis = cOpen.map((f, idx) => getNoteMidiCached(lowG.at(idx) ?? 'G3') + f);
    expect(Math.min(...highGMidis) % 12).toBe(0); // В High-G самая низкая нота — C4 (chroma 0)
    expect(Math.min(...lowGMidis) % 12).toBe(7); // В Low-G самая низкая нота — G3 (chroma 7)

    const highGBadges = inspectVoicingBadges('C', cOpen, highG);
    const lowGBadges = inspectVoicingBadges('C', cOpen, lowG);
    expect(highGBadges.some((b) => b.key === 'inversion')).toBe(false);
    expect(lowGBadges.some((b) => b.key === 'inversion')).toBe(true);
  });

  test('12. Сквозной аудит гармонии: вторичные доминанты, модальные заимствования, круг 12 полутонов и смена строя', () => {
    const highG = Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ];
    const baritone = Array.of('D3', 'G3', 'B3', 'E4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ];

    // 1. Вторичные доминанты и модальные заимствования
    const secDomAnalysis = analyzeChordProgression('C E7 Am F', highG);
    expect(secDomAnalysis.detectedKey).toBe('C major');
    expect(secDomAnalysis.chords.at(1)?.harmonicFunction).toBe('SD');

    const modalBorrowAnalysis = analyzeChordProgression('C F Fm C', highG);
    expect(modalBorrowAnalysis.detectedKey).toBe('C major');
    expect(modalBorrowAnalysis.chords.at(2)?.harmonicFunction).toBe('S');

    // 2. Каждая предложенная замена и проходящий аккорд играбельны на укулеле
    const baseChain = Array.of('Cmaj7', 'Am7', 'Dm7', 'G7');
    for (const sym of baseChain) {
      for (const sub of getHarmonicSubstitutions(sym)) {
        expect(
          generateChordVoicings(sub, highG, 12, { omissionMode: 'all' }).length,
          `Замена ${sub} для ${sym} должна иметь аппликатуры`,
        ).toBeGreaterThan(0);
      }
      const passing = suggestPassingChord(sym);
      if (passing) {
        expect(
          generateChordVoicings(passing, highG, 12, { omissionMode: 'all' }).length,
          `Проходящий аккорд ${passing} перед ${sym} должен иметь аппликатуры`,
        ).toBeGreaterThan(0);
      }
    }

    // 3. Полный круг транспонирования (+1 полутон × 12 раз) через applyCapoToChord возвращает исходные тоники
    const complexProg = Array.of('Cmaj7', 'Am7', 'Dm7', 'G7', 'Fmaj7', 'Bm7b5', 'E7');
    let currentStepProg = Array.from(complexProg);

    for (let step = 1; step <= 12; step += 1) {
      currentStepProg = currentStepProg.map((ch) => applyCapoToChord(ch, -1));
      for (const shiftedChord of currentStepProg) {
        const voicings = generateChordVoicings(shiftedChord, highG, 12, { omissionMode: 'all' });
        expect(
          voicings.length,
          `На шаге +${step} аккорд ${shiftedChord} должен иметь играбельные аппликатуры`,
        ).toBeGreaterThan(0);
      }
    }

    for (let idx = 0; idx < complexProg.length; idx += 1) {
      const origRoot = (complexProg.at(idx) ?? '').match(/^([A-G][#b]?)/)?.at(1) ?? 'C';
      const finalRoot = (currentStepProg.at(idx) ?? '').match(/^([A-G][#b]?)/)?.at(1) ?? 'C';
      expect(Note.chroma(finalRoot)).toBe(Note.chroma(origRoot));
    }

    // 4. Смена строя High-G -> Baritone пересчитывает аппликатуры под баритоновый диапазон (D3 G3 B3 E4)
    const highGAnalysis = analyzeChordProgression('C G Am F', highG);
    const baritoneAnalysis = analyzeChordProgression('C G Am F', baritone);
    expect(highGAnalysis.chords.at(0)?.selectedVoicing?.frets).not.toEqual(
      baritoneAnalysis.chords.at(0)?.selectedVoicing?.frets,
    );
  });
});
