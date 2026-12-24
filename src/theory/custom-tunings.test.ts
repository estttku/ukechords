import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { REAL_STRUM_PATTERNS } from '../audio/strum-patterns';
import { SearchableDropdown } from '../components/SearchableDropdown';
import { VoicingBadgesLine } from '../components/VoicingBadgesLine';
import { getRhythmPatternTooltip } from '../data/rhythm-descriptions';
import { createTranslator } from '../i18n';
import {
  getStandardTunings,
  parsePresetFromToml,
  resolveTuningStrings,
  serializePresetToToml,
} from '../utils/preset-toml';
import { findBarrePositionsForChord } from './barre-lookup';
import { collectAllTagsFromSheets } from './chordpro-tags';
import { inspectVoicingBadges } from './voicing-badges';

const INSTRUMENT_HASH_PREFIX = 'heavy-ukulele-chords-';
const HIGH_G = getStandardTunings()['high-g'];

describe(`${INSTRUMENT_HASH_PREFIX}custom-tunings-and-badges: Строи, баррэ, бейджи и сортировка тегов`, () => {
  test('1. Баррэ-поиск находит позиции для G#/Ab и A с минором и септаккордом (m / 7 / m7)', () => {
    const cases = Array.of(
      { root: 'G#', quality: 'm' as const },
      { root: 'Ab', quality: 'm' as const },
      { root: 'G#', quality: '7' as const },
      { root: 'Ab', quality: '7' as const },
      { root: 'A', quality: 'm' as const },
      { root: 'A', quality: '7' as const },
      { root: 'A', quality: 'm7' as const },
    );

    for (const c of cases) {
      const matches = findBarrePositionsForChord(c.root, c.quality, HIGH_G, 11);
      expect(matches.length).toBeGreaterThanOrEqual(2);
      for (const m of matches) {
        expect(m.barreFret).toBeGreaterThanOrEqual(1);
        expect(m.barreFret).toBeLessThanOrEqual(12);
      }
    }
  });

  test('2. Порядок бейджей строго следует теории музыки: [нет осн.т., обращение, нет квинты, остальные...]', () => {
    // G13 [0, 2, 1, 2] -> G4, D4, F4, B4: бас D4 (обращение), отсутствуют 9-я (A) и 13-я (E)
    const g13Frets = Array.of(0, 2, 1, 2) as unknown as readonly [number, number, number, number];
    const g13Badges = inspectVoicingBadges('G13', g13Frets, HIGH_G);
    expect(g13Badges.map((b) => b.key)).toEqual(Array.of('inversion', 'no-ninth', 'no-thirteenth'));

    // Точечный кейс со скриншота: Am7add11 (A, C, E, G, D) в High-G
    // Вариация #1 [0, 0, 0, 0] -> G4, C4, E4, A4: бас C4 (обращение), отсутствует 11-я (D)
    const am7add11Var1 = Array.of(0, 0, 0, 0) as unknown as readonly [
      number,
      number,
      number,
      number,
    ];
    expect(inspectVoicingBadges('Am7add11', am7add11Var1, HIGH_G).map((b) => b.key)).toEqual(
      Array.of('inversion', 'no-eleventh'),
    );

    // Вариация #6 [2, 0, 0, 3] -> A4, C4, E4, C5: бас C4 (обращение), отсутствуют 7-я (G) и 11-я (D)
    const am7add11Var6 = Array.of(2, 0, 0, 3) as unknown as readonly [
      number,
      number,
      number,
      number,
    ];
    expect(inspectVoicingBadges('Am7add11', am7add11Var6, HIGH_G).map((b) => b.key)).toEqual(
      Array.of('inversion', 'no-seventh', 'no-eleventh'),
    );

    // Вариация #3 [2, 2, 0, 0] -> A4, D4, E4, A4: бас D4 (обращение), отсутствуют 3-я (C) и 7-я (G)
    const am7add11Var3 = Array.of(2, 2, 0, 0) as unknown as readonly [
      number,
      number,
      number,
      number,
    ];
    expect(inspectVoicingBadges('Am7add11', am7add11Var3, HIGH_G).map((b) => b.key)).toEqual(
      Array.of('inversion', 'no-third', 'no-seventh'),
    );

    // Сворачивание в "..." при > 4 бейджах: Cmaj13 (C, E, G, B, D, A) в Low-G при [0, 0, 3, 10] -> G3, C4, G4, G5
    // бас G3 (обращение), нет 3-й (E), нет 7-й (B), нет 9-й (D), нет 13-й (A) -> 5 бейджей -> сворачивается в ...
    const lowG = getStandardTunings()['low-g'];
    const { t } = createTranslator('ru');
    const cmaj13InversionFrets = Array.of(0, 0, 3, 10) as unknown as readonly [
      number,
      number,
      number,
      number,
    ];
    const cmaj13Badges = inspectVoicingBadges('Cmaj13', cmaj13InversionFrets, lowG);
    expect(cmaj13Badges.length, `Получены бейджи: ${JSON.stringify(cmaj13Badges)}`).toBe(5);
    expect(cmaj13Badges.map((b) => b.key)).toEqual(
      Array.of('inversion', 'no-third', 'no-seventh', 'no-ninth', 'no-thirteenth'),
    );

    const html = renderToStaticMarkup(
      createElement(VoicingBadgesLine, {
        symbol: 'Cmaj13',
        frets: cmaj13InversionFrets,
        tuningStrings: lowG,
        t,
      }),
    );
    expect(html).toContain('>...</');
    expect(html).toContain('обращение');
    expect(html).toContain('нет терции');
    expect(html).toContain('нет 7-й');
    expect(html).toContain('нет 9-й');
    expect(html).toContain('data-tip="[обращение, нет терции, нет 7-й, нет 9-й, нет 13-й]');
  });

  test('3. Пользовательские строи сохраняются и импортируются через TOML и корректно разрешаются', () => {
    const customList = Array.of({
      id: 'ct-1',
      name: 'Open D Uke',
      strings: Array.of('F#4', 'D4', 'F#4', 'A4') as unknown as readonly [
        string,
        string,
        string,
        string,
      ],
    });

    const toml = serializePresetToToml({
      version: 1,
      title: 'Custom Tunings Pack',
      tuningId: 'custom:ct-1',
      customTunings: customList.map((c) => ({ name: c.name, strings: c.strings })),
    });

    const expectedStrings = Array.of('F#4', 'D4', 'F#4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ];
    const parsed = parsePresetFromToml(toml);
    expect(parsed).not.toBeNull();
    expect(parsed?.customTunings?.at(0)?.name).toBe('Open D Uke');
    expect(parsed?.customTunings?.at(0)?.strings).toEqual(expectedStrings);

    const resolved = resolveTuningStrings('custom:ct-1', HIGH_G, customList);
    expect(resolved).toEqual(expectedStrings);
  });

  test('4. Теги в Партитурах сортируются по частоте использования в последних 20 открытых песнях', () => {
    const sheets = Array.of(
      { id: 's1', content: '{title: Song 1}\n{tags: Pop, Rock}\n[C]Text' },
      { id: 's2', content: '{title: Song 2}\n{tags: Jazz}\n[Dm7]Text' },
      { id: 's3', content: '{title: Song 3}\n{tags: Jazz, Swing}\n[G7]Text' },
      { id: 's4', content: '{title: Song 4}\n{tags: Folk}\n[Am]Text' },
    );

    // Jazz встретился 3 раза (s2, s3, s2), Pop и Rock по 1 разу (s1), Folk — 0 раз
    const recentIds = Array.of('s2', 's3', 's2', 's1');
    const sortedTags = collectAllTagsFromSheets(sheets, recentIds);

    expect(sortedTags.at(0)?.tag).toBe('Jazz');
    expect(sortedTags.at(0)?.count).toBe(2);
    expect(sortedTags.at(-1)?.tag).toBe('Folk');

    // Проверка окна в 20 песен: 21-й старый просмотр s4 (Folk) отбрасывается (счёт 0, как у Swing -> идёт по алфавиту перед Swing)
    const window20 = Array.of(...Array.from({ length: 20 }, () => 's1'), 's4');
    const sortedWindow20 = collectAllTagsFromSheets(sheets, window20);
    expect(sortedWindow20.at(0)?.tag).toBe('Pop');
    expect(sortedWindow20.at(-1)?.tag).toBe('Swing');
  });

  test('5. SearchableDropdown в режиме autoWidth подстраивается под содержимое и показывает полное имя боя в подсказке', () => {
    const firstStrum = REAL_STRUM_PATTERNS.at(0);
    expect(firstStrum).toBeDefined();
    if (!firstStrum) return;

    const desc = getRhythmPatternTooltip(firstStrum.id, 'strum', 'ru');
    const fullTip = `${firstStrum.name}\n${desc}`;
    const html = renderToStaticMarkup(
      createElement(SearchableDropdown, {
        autoWidth: true,
        options: Array.of({ value: firstStrum.id, label: firstStrum.name, tooltip: fullTip }),
        value: firstStrum.id,
        onChange: () => {},
        triggerTooltip: fullTip,
      }),
    );

    expect(html).toContain('truncate');
    expect(html).toContain(firstStrum.name);
  });

  test('6. Сложные альтерированные аккорды: формулировки подсказок без дубля предлога «с», отступ заголовка pr-6 и инвариант бейджей > 3', () => {
    const { describeChordFullName } =
      require('./chord-substitutions') as typeof import('./chord-substitutions');
    const { ChordDiagramSvg } =
      require('../components/ChordDiagramSvg') as typeof import('../components/ChordDiagramSvg');
    const { buildVoicingFromFrets } =
      require('./chord-table-presets') as typeof import('./chord-table-presets');
    const { t } = createTranslator('ru');

    // 1. Многосоставные альтерации и надстройки не дублируют предлог «с»
    const alteredChords = Array.of(
      'C13b9#11',
      'G7#9b13',
      'D7b5b9',
      'F#7#5#9',
      'Bb13sus4',
      'Am7add11',
      'Cmaj9#11',
      'E7b9#11',
    );

    for (const sym of alteredChords) {
      const ruDesc = describeChordFullName(sym, 'ru');
      const enDesc = describeChordFullName(sym, 'en');
      expect(ruDesc).not.toMatch(/,\s*с\s+/);
      expect(enDesc.length).toBeGreaterThan(6);
    }

    expect(describeChordFullName('C13b9#11', 'ru')).toBe(
      'До доминантовый терцдецимаккорд с пониженной 9-й, повышенной 11-й',
    );
    expect(describeChordFullName('G7#9b13', 'ru')).toBe(
      'Соль доминантсептаккорд с повышенной 9-й, пониженной 13-й',
    );

    // 2. Длинные заголовки (>= 7 символов) в compact-диаграмме получают защитный правый отступ pr-6 от иконок
    const sampleVoicing = buildVoicingFromFrets(
      Array.of(0, 0, 0, 0) as unknown as readonly [number, number, number, number],
    );
    const longSymbols = Array.of('C13b9#11', 'Am7add11', 'Bbmaj13', 'G#m(maj7)', 'D7#9b13');
    for (const sym of longSymbols) {
      const cardHtml = renderToStaticMarkup(
        createElement(ChordDiagramSvg, {
          symbol: sym,
          voicing: sampleVoicing,
          tuningStrings: HIGH_G,
          compact: true,
          showLike: true,
          showExportSvg: true,
        }),
      );
      expect(cardHtml).toContain('pr-6');
    }

    const shortSymbols = Array.of('C', 'Am7', 'Dm7b5');
    for (const sym of shortSymbols) {
      const cardHtml = renderToStaticMarkup(
        createElement(ChordDiagramSvg, {
          symbol: sym,
          voicing: sampleVoicing,
          tuningStrings: HIGH_G,
          compact: true,
          showLike: true,
          showExportSvg: true,
        }),
      );
      expect(cardHtml).not.toContain('pr-6');
    }

    // 3. Инвариант сворачивания бейджей: <= 3 бейджа выводятся без "...", >= 4 бейджа сворачиваются с "..."
    // C13b9#11 [2, 0, 2, 0] в High-G -> A4, C4, F#4, A4: бас C4 (нет обращения),
    // отсутствуют 4 ступени: квинта (G), 3-я (E), 7-я (Bb), 9-я (Db) -> ровно 4 бейджа -> должно быть "..."
    const c13b9s11Var8 = Array.of(2, 0, 2, 0) as unknown as readonly [
      number,
      number,
      number,
      number,
    ];
    const badges4 = inspectVoicingBadges('C13b9#11', c13b9s11Var8, HIGH_G);
    expect(badges4.map((b) => b.key)).toEqual(
      Array.of('no-fifth', 'no-third', 'no-seventh', 'no-ninth'),
    );

    const html4Collapsed = renderToStaticMarkup(
      createElement(VoicingBadgesLine, {
        symbol: 'C13b9#11',
        frets: c13b9s11Var8,
        tuningStrings: HIGH_G,
        t,
      }),
    );
    expect(html4Collapsed).toContain('>...</');
    expect(html4Collapsed).toContain('нет квинты');
    expect(html4Collapsed).toContain('нет терции');
    expect(html4Collapsed).toContain('нет 7-й');
    expect(html4Collapsed).not.toContain('>нет 9-й<');
    expect(html4Collapsed).toContain('data-tip="[нет квинты, нет терции, нет 7-й, нет 9-й]');
  });
});
