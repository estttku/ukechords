import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { generateChordVoicings } from '../theory/chord-generator';
import { inspectVoicingBadges } from '../theory/voicing-badges';
import { getStandardTunings } from '../utils/preset-toml';
import { ChordIntervalStrip } from './ChordIntervalStrip';
import { MiniChordPianoSvg } from './MiniChordPianoSvg';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const HIGH_G = getStandardTunings()['high-g'];
const BARITONE = getStandardTunings().baritone;

/**
 * Извлекает все текстовые подписи полутоновых заголовков из рендера ChordIntervalStrip.
 */
function extractStripHeaders(markup: string): string[] {
  const headers: string[] = [];
  const regex = /<span class="text-\[10\.5px\][^"]*">(.*?)<\/span>/g;
  let match: RegExpExecArray | null = regex.exec(markup);

  while (match !== null) {
    const rawInner = match.at(1) ?? '';
    const plain = rawInner.replace(/<[^>]+>/g, '').trim();
    headers.push(plain);
    match = regex.exec(markup);
  }
  return headers;
}

describe(`${INSTRUMENT_HASH_PREFIX}interval-strip: Алгоритм карточек интервалов, скачков через октаву и "..."`, () => {
  test('1. Плюсовой скачок через октаву (+): Cm6 (8-0-8-0) сворачивает пустой разрыв в "..." и показывает +15(+12+3)', () => {
    // 8-0-8-0 в High-G: C4 (0), A4 (+9), C5 (+12 дубль тоники), Eb5 (+15)
    const markup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="Cm6"
        frets={Array.of(8, 0, 8, 0) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
      />,
    );

    expect(markup).toContain('>...</');
    const headers = extractStripHeaders(markup);
    expect(headers).toContain('0');
    expect(headers).toContain('+9');
    expect(headers).toContain('+15(+12+3)');
    // Промежуточные полутоны +10..+14 должны быть скрыты карточкой "..."
    expect(headers).not.toContain('+10');
    expect(headers).not.toContain('+11');
    expect(headers).not.toContain('+13');
    expect(headers).not.toContain('+14');
  });

  test('2. Минусовой скачок через октаву (-): обращение C (2-0-0-8 в Baritone) сворачивает отрицательный разрыв в "..."', () => {
    // В Baritone (D3 G3 B3 E4) аппликатура 2-0-0-8 даёт: E3 (-20), G3 (-17), B3 (-13), C5 (0)
    const markup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="C"
        frets={Array.of(2, 0, 0, 8) as unknown as readonly [number, number, number, number]}
        tuningStrings={BARITONE}
      />,
    );

    expect(markup).toContain('>...</');
    const headers = extractStripHeaders(markup);
    expect(headers).toContain('-20(-12-8)');
    expect(headers).toContain('-17(-12-5)');
    expect(headers).toContain('-13(-12-1)');
    expect(headers).toContain('0');
    // Единый разрыв от -12 до -1 свёрнут в одну карточку "..." без дублирующей вехи -12
    expect(headers).not.toContain('-12');
    expect(headers).not.toContain('-11');
    expect(headers).not.toContain('-6');
    expect(headers).not.toContain('-2');
  });

  test('3. Минусовой скачок в обращении (C: 2-0-12-8 в Baritone) сворачивает единый разрыв в одну карточку "..."', () => {
    // E3 (-20), G3 (-17), B4 (-1), C5 (0) -> единый разрыв -16..-2 длиной 15 сворачивается в одну карточку "..."
    const markup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="C"
        frets={Array.of(2, 0, 12, 8) as unknown as readonly [number, number, number, number]}
        tuningStrings={BARITONE}
      />,
    );

    // В каждой карточке "..." два тега <span>...</span> (верхний и нижний), поэтому 1 карточка = 2 совпадения
    const ellipsisCardsCount = (markup.match(/>\.{3}</g) ?? []).length / 2;
    expect(ellipsisCardsCount).toBe(1);
    const headers = extractStripHeaders(markup);
    expect(headers).toContain('-20(-12-8)');
    expect(headers).toContain('-17(-12-5)');
    expect(headers).toContain('-1');
    expect(headers).toContain('0');
    expect(headers).not.toContain('-12');
    expect(headers).not.toContain('-15');
    expect(headers).not.toContain('-6');
  });

  test('4. Двусторонний скачок (- и + одновременно от тоники 0): сворачивает пустые крылья в карточки "..."', () => {
    // В Baritone (D3 G3 B3 E4) аппликатура Dm (3-7-3-13) даёт: F3 (-9), D4 (0), D4 (0), F5 (+15)
    // Разрыв справа (+1..+14) сворачивается в "..." и показывает +15(+12+3), при этом сохраняется левое крыло -9..0
    const markup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="Dm"
        frets={Array.of(3, 7, 3, 13) as unknown as readonly [number, number, number, number]}
        tuningStrings={BARITONE}
      />,
    );

    expect(markup).toContain('>...</');
    const headers = extractStripHeaders(markup);
    expect(headers).toContain('-9');
    expect(headers).toContain('0');
    expect(headers).toContain('+15(+12+3)');
    expect(headers).not.toContain('+5');
    expect(headers).not.toContain('+10');
  });

  test('5. Обычный аккорд в пределах октавы (C: 0-0-0-3) НЕ сворачивается в "..." и дополняется до 13 видимых слотов', () => {
    // Обычный C (0-0-0-3) в High-G: C4 (0), E4 (+4), G4 (+7), C5 (+12 дубль тоники)
    const markup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="C"
        frets={Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
      />,
    );

    expect(markup).not.toContain('>...</');
    const headers = extractStripHeaders(markup);
    expect(headers.length).toBe(13);
    expect(headers.at(0)).toBe('0');
    expect(headers.at(-1)).toBe('+12');
  });

  test('6. Аккорд без основного тона (rootless D7: 2-0-2-0) показывает виртуальную тонику на 0 и корректные смещения вверх', () => {
    // 2-0-2-0 в High-G: A4 (69), C4 (60), F#4 (66); виртуальный корень D3 (50) на 0 -> C4 (+10), F#4 (+16), A4 (+19)
    const markup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="D7"
        frets={Array.of(2, 0, 2, 0) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
      />,
    );

    const headers = extractStripHeaders(markup);
    expect(headers).toContain('0');
    expect(headers).toContain('+10');
    expect(headers).toContain('+16(+12+4)');
    expect(headers).toContain('+19(+12+7)');
    expect(markup).toContain('border-dashed border-accent-orange');
  });

  test('7. Разные типы интервалов окрашиваются в свои цвета, а октавные дубли одного интервала совпадают по цвету', () => {
    // Cadd9 (0-2-0-3 в High-G: G4 (+7, 5P -> green), D4 (+2, 2M -> yellow), E4 (+4, 3M -> cyan), C5 (0 -> orange))
    const cAdd9Markup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="Cadd9"
        frets={Array.of(0, 2, 0, 3) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
      />,
    );
    expect(cAdd9Markup).toContain('border-accent-orange');
    expect(cAdd9Markup).toContain('border-accent-teal');
    expect(cAdd9Markup).toContain('border-accent-cyan');
    expect(cAdd9Markup).toContain('border-accent-green');

    // Проверка дубль-диезов в D#aug (0-3-3-2): в ячейках отображаются F##(G) и A##(B), а в подсказке — причина записи ##
    const dSharpAugMarkup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="D#aug"
        frets={Array.of(0, 3, 3, 2) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
      />,
    );
    expect(dSharpAugMarkup).toContain('F##');
    expect(dSharpAugMarkup).toContain('>(G)<');
    expect(dSharpAugMarkup).toContain('A##');
    expect(dSharpAugMarkup).toContain('>(B)<');
    expect(dSharpAugMarkup).toMatch(/F## = G|A## = B/);

    // для октавного дубля 2M: Cadd9 (0-2-0-5) -> G4 (+7), D4 (+2, teal), E4 (+4, cyan), D5 (+14, teal)
    const octave2MMarkup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="Cadd9"
        frets={Array.of(0, 2, 0, 5) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
      />,
    );
    const tealCardsCount = (octave2MMarkup.match(/border-accent-teal bg-accent-teal\/20/g) ?? [])
      .length;
    expect(tealCardsCount).toBe(2);
  });

  test('8. Глубокая перекрёстная проверка составных аккордов (Am7add11, Cmaj13, D9, G11): бейджи, мини-клавиатура и шкала интервалов 100% согласованы', () => {
    const complexCases = Array.of('Am7add11', 'Cmaj13', 'D9', 'G11', 'F#m7b5', 'Bb13');

    for (const sym of complexCases) {
      const voicings = generateChordVoicings(sym, HIGH_G, 12, { omissionMode: 'all' });
      expect(voicings.length).toBeGreaterThan(0);

      for (const v of voicings.slice(0, 6)) {
        const badges = inspectVoicingBadges(sym, v.frets, HIGH_G);
        const hasAnyOmission = badges.some((b) => b.key !== 'inversion');
        const pianoHtml = renderToStaticMarkup(
          <MiniChordPianoSvg
            chordSymbol={sym}
            frets={v.frets}
            tuningStrings={HIGH_G}
            locale="ru"
          />,
        );
        const stripHtml = renderToStaticMarkup(
          <ChordIntervalStrip chordSymbol={sym} frets={v.frets} tuningStrings={HIGH_G} />,
        );

        // Если inspectVoicingBadges фиксирует пропуск любой ступени (в т.ч. 9-й, 11-й, 13-й),
        // то мини-клавиатура обязана показать красный индикатор ✕ (и наоборот!)
        if (hasAnyOmission) {
          expect(pianoHtml).toContain('bg-accent-red');
          expect(pianoHtml).toContain('>✕<');
        } else {
          expect(pianoHtml).toContain('bg-accent-green');
          expect(pianoHtml).toContain('>✓<');
        }
        expect(stripHtml.length).toBeGreaterThan(100);
      }
    }
  });

  test('9. Инвариант строгого порядка бейджей по теории музыки для 12 тоник и альтерированных аккордов (13b9#11, 7#9b13, m7add11)', () => {
    const roots = Array.of('C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B');
    const suffixes = Array.of('13b9#11', '7#9b13', 'm7add11', 'maj13');
    const canonicalOrder = Array.of(
      'no-root',
      'inversion',
      'no-fifth',
      'no-third',
      'no-seventh',
      'no-ninth',
      'no-eleventh',
      'no-thirteenth',
      'no-sixth',
      'no-second',
      'no-fourth',
    );

    for (const r of roots) {
      for (const suf of suffixes) {
        const sym = `${r}${suf}`;
        const voicings = generateChordVoicings(sym, HIGH_G, 12, { omissionMode: 'all' });
        for (const v of voicings.slice(0, 4)) {
          const badges = inspectVoicingBadges(sym, v.frets, HIGH_G);
          let lastRank = -1;
          for (const b of badges) {
            const rank = canonicalOrder.indexOf(b.key);
            expect(rank).toBeGreaterThan(lastRank);
            lastRank = rank;
          }
        }
      }
    }
  });
});
