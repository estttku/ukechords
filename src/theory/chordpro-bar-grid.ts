import type { ParsedSongLine } from './chordpro-parser';

export interface BarGridChordItem {
  chord: string;
  text: string;
  lineIdx: number;
  segIdx: number;
}

export interface BarGridCell {
  items: BarGridChordItem[];
}

export interface BarGridRow {
  kind: 'meta' | 'bars' | 'plain-lyric' | 'empty';
  metaKey?: string;
  metaValue?: string;
  verseNumber?: number;
  leadInText?: string;
  cells: BarGridCell[];
  plainText?: string;
  lineIdx: number;
}

/**
 * Преобразует разобранные строки ChordPro в табличную сетку тактов с автоматической нумерацией куплетов.
 */
export function buildChordProBarGrid(
  lines: readonly ParsedSongLine[],
  barsPerRow = 2,
): BarGridRow[] {
  const safeCols = Math.max(1, Math.min(4, Math.round(barsPerRow)));
  const rows: BarGridRow[] = [];

  let currentVerse = 1;
  let hasContentInCurrentVerse = false;
  let verseNumberPlacedInSection = false;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
    const line = lines.at(lineIdx);
    if (!line) continue;

    if (line.type === 'empty') {
      if (hasContentInCurrentVerse) {
        currentVerse += 1;
        hasContentInCurrentVerse = false;
        verseNumberPlacedInSection = false;
      }
      rows.push({
        kind: 'empty',
        cells: [],
        lineIdx,
      });
      continue;
    }

    if (line.type === 'meta') {
      rows.push({
        kind: 'meta',
        metaKey: line.metaKey,
        metaValue: line.metaValue,
        cells: [],
        lineIdx,
      });
      continue;
    }

    // Разбираем строку песни на затакт (текст до первого аккорда) и элементы с аккордами
    let leadInText = '';
    const chordItems: BarGridChordItem[] = [];

    for (let segIdx = 0; segIdx < line.segments.length; segIdx += 1) {
      const seg = line.segments.at(segIdx);
      if (!seg) continue;

      if (seg.chord === null) {
        if (chordItems.length === 0) {
          leadInText += seg.text;
        } else {
          const prev = chordItems.at(-1);
          if (prev) {
            prev.text += seg.text;
          }
        }
      } else {
        chordItems.push({
          chord: seg.chord,
          text: seg.text,
          lineIdx,
          segIdx,
        });
      }
    }

    // Строка без аккордов (например, ремарка или прозаическая вставка)
    if (chordItems.length === 0) {
      const trimmedPlain = leadInText.trim();
      if (!trimmedPlain) {
        rows.push({ kind: 'empty', cells: [], lineIdx });
        continue;
      }

      const showVerse = !verseNumberPlacedInSection;
      if (showVerse) {
        verseNumberPlacedInSection = true;
      }
      hasContentInCurrentVerse = true;

      rows.push({
        kind: 'plain-lyric',
        verseNumber: showVerse ? currentVerse : undefined,
        plainText: leadInText,
        cells: [],
        lineIdx,
      });
      continue;
    }

    // Распределяем аккорды по колонкам тактов:
    // Если аккордов <= safeCols, каждый попадает в свой такт; если больше — группируем парами в такт
    const cells: BarGridCell[] = Array.from({ length: safeCols }, () => ({ items: [] }));

    if (chordItems.length <= safeCols) {
      for (let i = 0; i < chordItems.length; i += 1) {
        const item = chordItems.at(i);
        const cell = cells.at(i);
        if (item && cell) {
          cell.items.push(item);
        }
      }
    } else {
      const itemsPerCell = Math.ceil(chordItems.length / safeCols);
      for (let i = 0; i < chordItems.length; i += 1) {
        const targetCol = Math.min(safeCols - 1, Math.floor(i / itemsPerCell));
        const item = chordItems.at(i);
        const cell = cells.at(targetCol);
        if (item && cell) {
          cell.items.push(item);
        }
      }
    }

    // Если слово разрывается границей соседних тактов (например, [C]do[Dm]o), ставим дефисы с обеих сторон (do- и -o)
    for (let colIdx = 0; colIdx < cells.length - 1; colIdx += 1) {
      const currCell = cells.at(colIdx);
      const nextCell = cells.at(colIdx + 1);
      const lastInCurr = currCell?.items.at(-1);
      const firstInNext = nextCell?.items.at(0);
      if (!lastInCurr || !firstInNext) continue;

      const endsWithLetter = /[A-Za-zА-Яа-яЁё]$/.test(lastInCurr.text);
      const startsWithLetter = /^[A-Za-zА-Яа-яЁё]/.test(firstInNext.text);
      if (endsWithLetter && startsWithLetter) {
        lastInCurr.text = `${lastInCurr.text}-`;
        firstInNext.text = `-${firstInNext.text}`;
      }
    }

    const showVerse = !verseNumberPlacedInSection;
    if (showVerse) {
      verseNumberPlacedInSection = true;
    }
    hasContentInCurrentVerse = true;

    rows.push({
      kind: 'bars',
      verseNumber: showVerse ? currentVerse : undefined,
      leadInText: leadInText.trim().length > 0 ? leadInText : undefined,
      cells,
      lineIdx,
    });
  }

  return rows;
}
