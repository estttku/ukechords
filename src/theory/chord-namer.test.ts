import { describe, expect, test } from 'bun:test';
import { getStandardTunings } from '../utils/preset-toml';
import { detectChordsFromFrets, detectUkuleleChordsDetailed } from './chord-namer';

const INSTRUMENT_HASH_PREFIX = 'heavy-ukulele-chords-';
const HIGH_G = getStandardTunings()['high-g'];
const LOW_G = getStandardTunings()['low-g'];

/**
 * Вспомогательный конструктор кортежа из 4 ладов.
 */
function fretsTuple(
  g: number,
  c: number,
  e: number,
  a: number,
): readonly [number, number, number, number] {
  return Array.of(g, c, e, a) as unknown as readonly [number, number, number, number];
}

describe(`${INSTRUMENT_HASH_PREFIX}namer: Обратный определитель аккордов — неполные формы и re-entrant`, () => {
  test('Определяет re-entrant 4-звучия на открытых и базовых позициях (0-0-0-0 -> C6 / Am7, 0-2-0-2 -> Em7 / G6)', () => {
    const openAll = detectUkuleleChordsDetailed(fretsTuple(0, 0, 0, 0), HIGH_G);
    const openSymbols = openAll.ukuleleVariants.map((v) => v.symbol);

    expect(openSymbols).toContain('C6');
    expect(openSymbols).toContain('Am7');
    expect(
      openAll.ukuleleVariants.some(
        (v) => (v.symbol === 'C6' || v.symbol === 'Am7') && v.omissionType === 're-entrant',
      ),
    ).toBe(true);

    const em7OrG6 = detectUkuleleChordsDetailed(fretsTuple(0, 2, 0, 2), HIGH_G);
    const em7Symbols = em7OrG6.ukuleleVariants.map((v) => v.symbol);
    expect(em7Symbols).toContain('Em7');
    expect(em7Symbols).toContain('G6');
  });

  test('Распознаёт аппликатуры без основного тона (no-root), например гавайский D7 (2-0-2-0)', () => {
    // 2-0-2-0 в High-G даёт ноты A4, C4, F#4, A4 (звучащие классы: A, C, F#) -> D7 без тоники D
    const res = detectUkuleleChordsDetailed(fretsTuple(2, 0, 2, 0), HIGH_G);
    const d7Variant = res.ukuleleVariants.find((v) => v.symbol === 'D7');

    expect(d7Variant).toBeDefined();
    expect(d7Variant?.omissionType).toBe('no-root');
    expect(d7Variant?.omittedNote).toBe('D');
  });

  test('Распознаёт аппликатуры без чистой квинты (no-fifth), например Am6 (2-0-2-0) и Fmaj7 (2-4-1-0)', () => {
    const am6Res = detectUkuleleChordsDetailed(fretsTuple(2, 0, 2, 0), HIGH_G);
    const am6Variant = am6Res.ukuleleVariants.find((v) => v.symbol === 'Am6');
    expect(am6Variant).toBeDefined();
    expect(am6Variant?.omissionType).toBe('no-fifth');
    expect(am6Variant?.omittedNote).toBe('E');

    // 2-4-1-0 в High-G даёт A4, E4, F4, A4 (классы F, A, E) -> Fmaj7 без чистой квинты C
    const fmaj7Res = detectUkuleleChordsDetailed(fretsTuple(2, 4, 1, 0), HIGH_G);
    const fmaj7Variant = fmaj7Res.ukuleleVariants.find((v) => v.symbol === 'Fmaj7');
    expect(fmaj7Variant).toBeDefined();
    expect(fmaj7Variant?.omissionType).toBe('no-fifth');
    expect(fmaj7Variant?.omittedNote).toBe('C');
  });

  test('Распознаёт доминантовые аппликатуры без терции (no-third), например G9 (0-2-1-0)', () => {
    // 0-2-1-0 в High-G даёт G4, D4, F4, A4 -> G9 без терции B
    const res = detectUkuleleChordsDetailed(fretsTuple(0, 2, 1, 0), HIGH_G);
    const g9Variant = res.ukuleleVariants.find((v) => v.symbol === 'G9');

    expect(g9Variant).toBeDefined();
    expect(g9Variant?.omissionType).toBe('no-third');
    expect(g9Variant?.omittedNote).toBe('B');
  });

  test('Чистые мажорные и минорные трезвучия (включая обращения High-G) не засоряются ложными септаккордами', () => {
    // A (2-1-0-0) в High-G имеет ноты A4, C#4, E4, A4 (бас C#4) -> чистое трезвучие A
    const aMajor = detectUkuleleChordsDetailed(fretsTuple(2, 1, 0, 0), HIGH_G);
    expect(aMajor.exactMatches).toContain('A');
    expect(aMajor.ukuleleVariants.length).toBe(0);

    // Dm (2-2-1-0) -> чистое трезвучие Dm
    const dMinor = detectUkuleleChordsDetailed(fretsTuple(2, 2, 1, 0), HIGH_G);
    expect(dMinor.exactMatches).toContain('Dm');
    expect(dMinor.ukuleleVariants.length).toBe(0);
  });

  test('Корректно обрабатывает заглушенные струны (-1), строй Low-G и одиночные ноты', () => {
    // Одиночная нота (остальные струны заглушены) -> пустой результат без ошибок
    const singleNote = detectUkuleleChordsDetailed(fretsTuple(-1, -1, -1, 3), HIGH_G);
    expect(singleNote.exactMatches).toEqual([]);
    expect(singleNote.ukuleleVariants).toEqual([]);

    // Аккорд Dm в строе Low-G с заглушенной 4-й струной (-1, 2, 1, 0) -> ноты D4, F4, A4
    const mutedG = detectChordsFromFrets(fretsTuple(-1, 2, 1, 0), LOW_G);
    expect(mutedG).toContain('Dm');

    // Полное C в Low-G (0, 0, 0, 3) -> бас G3 (C/G или C)
    const lowGC = detectChordsFromFrets(fretsTuple(0, 0, 0, 3), LOW_G);
    expect(lowGC.some((s) => s === 'C' || s === 'C/G')).toBe(true);
  });
});
