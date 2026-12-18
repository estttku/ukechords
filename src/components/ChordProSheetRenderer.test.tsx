import { describe, expect, test } from 'bun:test';
import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseChordProContent } from '../theory/chordpro-parser';
import { getStandardTunings } from '../utils/preset-toml';
import { ChordProSheetRenderer } from './ChordProSheetRenderer';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const HIGH_G = getStandardTunings()['high-g'];

function renderSheet(
  songText: string,
  options: {
    barGrid?: boolean;
    verseBlocks?: boolean;
    zebraLines?: boolean;
    lyricFontSize?: number;
    capoFret?: number;
    uppercaseLyrics?: boolean;
    highContrast?: boolean;
  } = {},
): string {
  const parsedLines = parseChordProContent(songText, 0);
  return renderToStaticMarkup(
    <ChordProSheetRenderer
      parsedLines={parsedLines}
      capoFret={options.capoFret ?? 0}
      lyricFontSize={options.lyricFontSize ?? 18}
      highContrast={options.highContrast ?? false}
      uppercaseLyrics={options.uppercaseLyrics ?? false}
      zebraLines={options.zebraLines ?? true}
      barGrid={options.barGrid ?? true}
      verseBlocks={options.verseBlocks ?? true}
      isSongPlaying={false}
      popupTarget={null}
      onTogglePopup={() => {}}
      resolveVoicing={() => ({ voicing: null, allVoicings: [], currentIndex: 0 })}
      onCycleVoicing={() => {}}
      activeStrings={HIGH_G}
      leftHanded={false}
      firstLineRef={createRef<HTMLDivElement | null>()}
      lastLineRef={createRef<HTMLDivElement | null>()}
    />,
  );
}

describe(`[${INSTRUMENT_HASH_PREFIX}sheet-renderer] Рендеринг партитуры, переносы строк, рамки куплетов и зебра`, () => {
  test('1. Длинные затакты, короткие окончания (<= 5 символов) и переносы внутри тактов получают правильные CSS-классы', () => {
    const complexSong = [
      '{title: Harbor Rhythm Test}',
      '{key: Am}',
      '',
      "Well, now, I [C]think you've got the [C7]rhy[ ]thm",
      'So [F]sing along, my [C]fri[Dm]end across the harbor [F]bay...',
    ].join('\n');

    const html = renderSheet(complexSong, {
      barGrid: true,
      verseBlocks: true,
      zebraLines: true,
      lyricFontSize: 22,
    });

    // Затакт сохраняет пробелы справа и не переносится благодаря print-lead-in-text и whitespace-pre
    expect(html).toContain('print-lead-in-text');
    expect(html).toContain('whitespace-pre');
    expect(html).toContain('Well, now, I ');

    // Короткие сегменты (rhy-, -thm, fri-, bay...) защищены от посимвольного разрыва через shrink-0
    expect(html).toContain('shrink-0');
    expect(html).toContain('rhy-');
    expect(html).toContain('-thm');
    expect(html).toContain('bay...');

    // Внутренний перенос длинной фразы использует whitespace-pre-wrap без break-words, чтобы не рвать слова по буквам
    expect(html).toContain('whitespace-pre-wrap');
    expect(html).not.toContain('break-words');

    // Тональность прижата к заголовку (-mt-2) и уменьшена по кеглю (20px при базовом 22px)
    expect(html).toMatch(/\[(Тональность|Key): Am\]/);
    expect(html).toContain('-mt-2');
    expect(html).toContain('font-size:20px');
  });

  test('2. Чередование зебры (print-zebra-even) продолжается непрерывно через границы нескольких куплетов', () => {
    // 1-й куплет: 3 строки (нечёт, чёт [зебра], нечёт)
    // 2-й куплет: 2 строки (чёт [зебра], нечёт) -> 1-я строка 2-го куплета обязана получить зебру!
    const multiVerseSong = [
      '[C]Verse 1 Line 1 (odd)',
      '[G]Verse 1 Line 2 (even - zebra)',
      '[Am]Verse 1 Line 3 (odd)',
      '',
      '[F]Verse 2 Line 1 (even - zebra)',
      '[G]Verse 2 Line 2 (odd)',
    ].join('\n');

    const html = renderSheet(multiVerseSong, {
      barGrid: true,
      verseBlocks: true,
      zebraLines: true,
    });

    const zebraMatches = html.match(/print-zebra-even/g) ?? [];
    expect(zebraMatches.length).toBe(2);

    // Оба куплета обёрнуты в карточки print-verse-card с нумерацией 1. и 2.
    const verseCards = html.match(/print-verse-card/g) ?? [];
    expect(verseCards.length).toBe(2);
    expect(html).toContain('>1.<');
    expect(html).toContain('>2.<');
  });

  test('3. Блоки куплетов и нумерация работают в обычном режиме (barGrid: false) и отключаются независимо', () => {
    const song = ['[C]First line', '[G]Second line', '', '[Am]Third line'].join('\n');

    // Обычный режим + рамки куплетов включены
    const stdWithBlocks = renderSheet(song, {
      barGrid: false,
      verseBlocks: true,
      zebraLines: false,
    });
    expect((stdWithBlocks.match(/print-verse-card/g) ?? []).length).toBe(2);
    expect(stdWithBlocks).toContain('>1.<');
    expect(stdWithBlocks).toContain('>2.<');
    expect(stdWithBlocks).not.toContain('print-zebra-even');

    // Тактовая сетка включена, но рамки куплетов выключены -> без рамок и без колонки номеров "1."
    const gridWithoutBlocks = renderSheet(song, {
      barGrid: true,
      verseBlocks: false,
      zebraLines: false,
    });
    expect(gridWithoutBlocks).not.toContain('print-verse-card');
    expect(gridWithoutBlocks).not.toContain('>1.<');
  });

  test('4. Висячие пустые строки в конце песни отрезаются и не создают пустых блоков на печати', () => {
    const songWithTrailingBlanks = ['[C]Only verse line', '', '', '   ', ''].join('\n');

    const htmlStandard = renderSheet(songWithTrailingBlanks, {
      barGrid: false,
      verseBlocks: false,
    });
    expect(htmlStandard).not.toContain('print-empty-line');

    const htmlGrid = renderSheet(songWithTrailingBlanks, {
      barGrid: true,
      verseBlocks: true,
    });
    expect((htmlGrid.match(/print-verse-card/g) ?? []).length).toBe(1);
  });

  test('5. Каподастр и высокий контраст корректно пересчитывают аккорды и стили в тактовой сетке', () => {
    const song = ['[D]Walk along [A]the shore', '[G]Under the [D]evening sky'].join('\n');
    const html = renderSheet(song, {
      barGrid: true,
      verseBlocks: true,
      zebraLines: true,
      capoFret: 2, // D -> C, A -> G, G -> F
      highContrast: true,
    });

    expect(html).toContain('>C<');
    expect(html).toContain('>G<');
    expect(html).toContain('>F<');
    expect(html).toContain('border-white/35');
    expect(html).toContain('bg-white/10');
  });
});
