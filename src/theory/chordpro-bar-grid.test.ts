import { describe, expect, test } from 'bun:test';
import { buildChordProBarGrid } from './chordpro-bar-grid';
import { applyTransposeAndCapoToSongText, parseChordProContent } from './chordpro-parser';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

describe(`[${INSTRUMENT_HASH_PREFIX}bar-grid] Тактовая сетка и нумерация куплетов ChordPro`, () => {
  test('1. Выделяет затакт (текст до первого аккорда), 2 такта на строку и нумерацию куплетов', () => {
    const song = [
      '{title: Harbor Lights Rhythm (Original Test)}',
      '',
      '[F]Walking down the [Dm]quiet wooden pier',
      'I [F]hear the gentle [Dm]ocean waves so near',
      '',
      '[F]Sailing out be-[Dm]neath the evening star',
      'A [F]melody is [Dm]drifting from afar',
    ].join('\n');

    const parsed = parseChordProContent(song, 0);
    const grid = buildChordProBarGrid(parsed, 2);

    const barRows = grid.filter((r) => r.kind === 'bars');
    expect(barRows.length).toBe(4);

    // 1-я строка 1-го куплета: номер куплета 1, без затакта, 2 такта (F и Dm)
    const r0 = barRows.at(0);
    expect(r0?.verseNumber).toBe(1);
    expect(r0?.leadInText).toBeUndefined();
    expect(r0?.cells.at(0)?.items.at(0)?.chord).toBe('F');
    expect(r0?.cells.at(0)?.items.at(0)?.text).toBe('Walking down the ');
    expect(r0?.cells.at(1)?.items.at(0)?.chord).toBe('Dm');
    expect(r0?.cells.at(1)?.items.at(0)?.text).toBe('quiet wooden pier');

    // 2-я строка 1-го куплета: без повторного номера куплета, затакт "I " перед [F]
    const r1 = barRows.at(1);
    expect(r1?.verseNumber).toBeUndefined();
    expect(r1?.leadInText).toBe('I ');
    expect(r1?.cells.at(0)?.items.at(0)?.chord).toBe('F');

    // 1-я строка 2-го куплета после пустой строки: номер куплета 2
    const r2 = barRows.at(2);
    expect(r2?.verseNumber).toBe(2);
    expect(r2?.cells.at(0)?.items.at(0)?.chord).toBe('F');

    // 2-я строка 2-го куплета: затакт "A " перед [F]
    const r3 = barRows.at(3);
    expect(r3?.verseNumber).toBeUndefined();
    expect(r3?.leadInText).toBe('A ');
  });

  test('2. Корректно распределяет 3 и 4 аккорда внутри одной строки в 2 колонки тактов без потери текста', () => {
    const lineWithThreeChords = 'So [F]sing along, my [C]fri-[Dm]end across the bay';
    const parsed = parseChordProContent(lineWithThreeChords, 0);
    const grid = buildChordProBarGrid(parsed, 2);

    const row = grid.at(0);
    expect(row?.kind).toBe('bars');
    expect(row?.leadInText).toBe('So ');
    // В 1-м такте 2 аккорда ([F] и [C]), во 2-м такте 1 аккорд ([Dm])
    expect(row?.cells.at(0)?.items.map((i) => i.chord)).toEqual(Array.of('F', 'C'));
    expect(row?.cells.at(1)?.items.map((i) => i.chord)).toEqual(Array.of('Dm'));
    expect(row?.cells.at(1)?.items.at(0)?.text).toBe('end across the bay');
  });

  test('3. Подряд идущие пустые строки не создают «пустых» пропусков в нумерации куплетов (1 -> 2 -> 3)', () => {
    const songWithExtraBlanks = [
      '[C]Verse one line',
      '',
      '',
      '',
      '[G]Verse two line',
      '',
      '[Am]Verse three line',
    ].join('\n');

    const grid = buildChordProBarGrid(parseChordProContent(songWithExtraBlanks, 0), 2);
    const verseNumbers = grid.filter((r) => r.verseNumber !== undefined).map((r) => r.verseNumber);

    expect(verseNumbers).toEqual(Array.of(1, 2, 3));
  });

  test('4. Строки без аккордов (plain-lyric) и инструментальные строки (только аккорды) сохраняют структуру', () => {
    const mixedSong = [
      '{title: Instrumental & Spoken}',
      '{key: C}',
      '{tags: Acoustic, Demo}',
      'Spoken intro without chords',
      '[C][G][Am][F]',
      '',
      '[Dm]Second section',
    ].join('\n');

    const grid = buildChordProBarGrid(parseChordProContent(mixedSong, 0), 2);

    expect(grid.at(0)?.kind).toBe('meta');
    expect(grid.at(1)?.kind).toBe('meta');

    // Текстовая строка без аккордов получает номер 1-го раздела
    const plainRow = grid.at(2);
    expect(plainRow?.kind).toBe('plain-lyric');
    expect(plainRow?.verseNumber).toBe(1);
    expect(plainRow?.plainText).toBe('Spoken intro without chords');

    // Инструментальная строка из 4 аккордов делится по 2 аккорда в каждый из 2 тактов
    const instRow = grid.at(3);
    expect(instRow?.kind).toBe('bars');
    expect(instRow?.verseNumber).toBeUndefined();
    expect(instRow?.cells.at(0)?.items.map((i) => i.chord)).toEqual(Array.of('C', 'G'));
    expect(instRow?.cells.at(1)?.items.map((i) => i.chord)).toEqual(Array.of('Am', 'F'));

    // Следующий блок получает номер 2
    const secondSection = grid.at(5);
    expect(secondSection?.verseNumber).toBe(2);
  });

  test('5. Сохраняет точные координаты lineIdx и segIdx при транспонировании для интерактивных кликов', () => {
    const song = '[Am]First [G]Second';
    const parsed = parseChordProContent(song, 2); // Am -> Bm, G -> A
    const grid = buildChordProBarGrid(parsed, 2);

    const row = grid.at(0);
    const firstItem = row?.cells.at(0)?.items.at(0);
    const secondItem = row?.cells.at(1)?.items.at(0);

    expect(firstItem).toEqual({
      chord: 'Bm',
      text: 'First ',
      lineIdx: 0,
      segIdx: 0,
    });
    expect(secondItem).toEqual({
      chord: 'A',
      text: 'Second',
      lineIdx: 0,
      segIdx: 1,
    });
  });

  test('6. Автоматически добавляет дефисы переноса с обеих сторон при разрыве слова границей такта', () => {
    // 1. Слово без дефиса ([C]do[Dm]o) -> на границе тактов появляются "do-" и "-o"
    const autoHyphenLine = 'So [F]sing along, my [C]do[Dm]o across the bay';
    const gridAuto = buildChordProBarGrid(parseChordProContent(autoHyphenLine, 0), 2);
    const firstCellItems = gridAuto.at(0)?.cells.at(0)?.items ?? [];
    const secondCellItems = gridAuto.at(0)?.cells.at(1)?.items ?? [];
    expect(firstCellItems.at(-1)?.text).toBe('do-');
    expect(secondCellItems.at(0)?.text).toBe('-o across the bay');

    // 2. Если дефис уже написан пользователем ([C]do-[Dm]o), дублирования дефиса не происходит
    const explicitHyphenLine = 'So [F]sing along, my [C]do-[Dm]o across the bay';
    const gridExplicit = buildChordProBarGrid(parseChordProContent(explicitHyphenLine, 0), 2);
    const explicitFirstCell = gridExplicit.at(0)?.cells.at(0)?.items ?? [];
    expect(explicitFirstCell.at(-1)?.text).toBe('do-');

    // 3. Если разрыв происходит внутри ОДНОГО такта (3 аккорда в 1-м такте), лишний дефис не ставится
    const insideSingleCell = '[F]First [C]do[Dm]o [G]Second [Am]Third';
    const gridSameCell = buildChordProBarGrid(parseChordProContent(insideSingleCell, 0), 2);
    const cellZero = gridSameCell.at(0)?.cells.at(0)?.items ?? [];
    expect(cellZero.at(1)?.text).toBe('do');
  });

  test('7. Поддерживает кириллицу: затакты, нумерацию куплетов и двусторонний перенос слова через такт', () => {
    const ruSong = [
      '{title: Вечерний причал}',
      '{key: Am}',
      '',
      'И [Am]снова над рекой плы[E7]вёт туман густой',
      '[Dm]Тихонько шепчет [Am]ветер нам с тобой',
      '',
      'А [C]звёзды отража[G]ются в воде',
    ].join('\n');

    const grid = buildChordProBarGrid(parseChordProContent(ruSong, 0), 2);
    const barRows = grid.filter((r) => r.kind === 'bars');
    expect(barRows.length).toBe(3);

    // 1-й куплет, 1-я строка: затакт "И " и разрыв слова "плы-" / "-вёт"
    expect(barRows.at(0)?.verseNumber).toBe(1);
    expect(barRows.at(0)?.leadInText).toBe('И ');
    expect(barRows.at(0)?.cells.at(0)?.items.at(0)?.text).toBe('снова над рекой плы-');
    expect(barRows.at(0)?.cells.at(1)?.items.at(0)?.text).toBe('-вёт туман густой');

    // 1-й куплет, 2-я строка: номер куплета не дублируется
    expect(barRows.at(1)?.verseNumber).toBeUndefined();

    // 2-й куплет: номер 2 и перенос "отража-" / "-ются"
    expect(barRows.at(2)?.verseNumber).toBe(2);
    expect(barRows.at(2)?.leadInText).toBe('А ');
    expect(barRows.at(2)?.cells.at(0)?.items.at(0)?.text).toBe('звёзды отража-');
    expect(barRows.at(2)?.cells.at(1)?.items.at(0)?.text).toBe('-ются в воде');
  });

  test('8. Корректно работает с нестандартным количеством колонок (1 и 4 такта) и граничными случаями', () => {
    // 1. Одиночный аккорд в строке (второй такт остаётся пустой ячейкой)
    const singleChordLine = 'Oh [G7]yeah!';
    const gridSingle = buildChordProBarGrid(parseChordProContent(singleChordLine, 0), 2);
    expect(gridSingle.at(0)?.leadInText).toBe('Oh ');
    expect(gridSingle.at(0)?.cells.length).toBe(2);
    expect(gridSingle.at(0)?.cells.at(0)?.items.at(0)?.chord).toBe('G7');
    expect(gridSingle.at(0)?.cells.at(1)?.items).toEqual([]);

    // 2. Сетка на 4 такта в строку для 4 слэш- и септаккордов
    const fourBarLine = '[Cmaj7]One [Am7/G]two [Dm7b5]three [G7#5]four';
    const gridFour = buildChordProBarGrid(parseChordProContent(fourBarLine, 0), 4);
    expect(gridFour.at(0)?.cells.length).toBe(4);
    expect(gridFour.at(0)?.cells.map((c) => c.items.at(0)?.chord)).toEqual(
      Array.of('Cmaj7', 'Am7/G', 'Dm7b5', 'G7#5'),
    );

    // 3. Дефис не ставится, если на границе соседних тактов стоит знак препинания или пробел
    const punctuationBoundary = '[C]stop, [G]go [Am]now';
    const gridPunct = buildChordProBarGrid(parseChordProContent(punctuationBoundary, 0), 2);
    expect(gridPunct.at(0)?.cells.at(0)?.items.at(0)?.text).toBe('stop, ');
    expect(gridPunct.at(0)?.cells.at(0)?.items.at(1)?.text).toBe('go ');
    expect(gridPunct.at(0)?.cells.at(1)?.items.at(0)?.text).toBe('now');
  });

  test('9. applyTransposeAndCapoToSongText постоянно пересчитывает аккорды и {key} без потери разметки', () => {
    const source = [
      '{title: Harbor Lights}',
      '{key: Am}',
      '{tags: Folk, Sea}',
      'I [Am]hear the [G]waves at [C]night',
    ].join('\n');

    // Транспонирование +2 (Am -> Bm, G -> A, C -> D) и каподастр 2 (-2 полутона обратно: Bm -> Am, A -> G, D -> C)
    const netZero = applyTransposeAndCapoToSongText(source, 2, 2);
    expect(netZero).toContain('{key: Am}');
    expect(netZero).toContain('I [Am]hear the [G]waves at [C]night');

    // Сдвиг +3 полутона при каподастре 0 (Am -> Cm, G -> Bb, C -> Eb)
    const shiftedUp3 = applyTransposeAndCapoToSongText(source, 3, 0);
    expect(shiftedUp3).toContain('{key: Cm}');
    expect(shiftedUp3).toContain('{tags: Folk, Sea}');
    expect(shiftedUp3).toContain('I [Cm]hear the [Bb]waves at [Eb]night');
  });

  test('10. Поддерживает пустой маркер такта [ ] для прижатия переноса слова к границе такта без аккорда', () => {
    const splitMarkerLine = '[F](Sing along, [ ]my[Dm]friend across the bay)';
    const grid = buildChordProBarGrid(parseChordProContent(splitMarkerLine, 0), 2);
    const row = grid.at(0);

    expect(row?.cells.at(0)?.items.map((i) => ({ chord: i.chord, text: i.text }))).toEqual(
      Array.of({ chord: 'F', text: '(Sing along, ' }, { chord: '', text: 'my-' }),
    );
    expect(row?.cells.at(1)?.items.map((i) => ({ chord: i.chord, text: i.text }))).toEqual(
      Array.of({ chord: 'Dm', text: '-friend across the bay)' }),
    );
  });

  test('11. Сложные переносы: заглавные буквы, ё/Ё, апострофы и разрыв в начале/конце длинного слова', () => {
    // Разрыв с заглавной буквой и буквой Ё
    const upperAndYo = '[Am]Пере[Dm]Ёлка и [G]Sun[C]Shine';
    const grid1 = buildChordProBarGrid(parseChordProContent(upperAndYo, 0), 2);
    const r1 = grid1.at(0);
    // В 1-м такте [Am]Пере и [Dm]Ёлка и , во 2-м такте [G]Sun и [C]Shine -> разрыв на границе тактов: "Ёлка и " (пробел -> дефис не ставится)
    expect(r1?.cells.at(0)?.items.at(1)?.text).toBe('Ёлка и ');

    // Разрыв непосредственно на границе 1-го и 2-го тактов с заглавной буквой: [Am]Sun[Dm]Shine
    const camelSplit = '[Am]Sun[Dm]Shine on the water';
    const grid2 = buildChordProBarGrid(parseChordProContent(camelSplit, 0), 2);
    expect(grid2.at(0)?.cells.at(0)?.items.at(0)?.text).toBe('Sun-');
    expect(grid2.at(0)?.cells.at(1)?.items.at(0)?.text).toBe('-Shine on the water');

    // Слово с апострофом перед аккордом (I [C]don't [G]wanna stop) -> пробел после апострофа, дефис не добавляется
    const apostropheLine = "I [C]don't [G]wanna stop";
    const grid3 = buildChordProBarGrid(parseChordProContent(apostropheLine, 0), 2);
    expect(grid3.at(0)?.leadInText).toBe('I ');
    expect(grid3.at(0)?.cells.at(0)?.items.at(0)?.text).toBe("don't ");
    expect(grid3.at(0)?.cells.at(1)?.items.at(0)?.text).toBe('wanna stop');
  });

  test('12. Чередование текстовых строк без аккордов (plain-lyric) и строк с аккордами внутри одного куплета', () => {
    const mixedVerse = [
      ' Spoken count: one, two, three, four',
      '[C]First sung [G]line',
      '(Echo response without chords)',
      '',
      'Second verse spoken intro',
      '[Am]Second verse [F]chords',
    ].join('\n');

    const grid = buildChordProBarGrid(parseChordProContent(mixedVerse, 0), 2);
    const contentRows = grid.filter((r) => r.kind === 'plain-lyric' || r.kind === 'bars');

    expect(contentRows.length).toBe(5);
    // Номер 1 получает самая первая строка куплета (даже если она без аккордов)
    expect(contentRows.at(0)?.kind).toBe('plain-lyric');
    expect(contentRows.at(0)?.verseNumber).toBe(1);
    expect(contentRows.at(1)?.kind).toBe('bars');
    expect(contentRows.at(1)?.verseNumber).toBeUndefined();
    expect(contentRows.at(2)?.kind).toBe('plain-lyric');
    expect(contentRows.at(2)?.verseNumber).toBeUndefined();

    // После пустой строки номер 2 получает первая строка второго куплета
    expect(contentRows.at(3)?.kind).toBe('plain-lyric');
    expect(contentRows.at(3)?.verseNumber).toBe(2);
    expect(contentRows.at(4)?.kind).toBe('bars');
    expect(contentRows.at(4)?.verseNumber).toBeUndefined();
  });
});
