import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type ReactNode, type RefObject, useMemo } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { applyCapoToChord } from '../theory/chord-substitutions';
import { buildChordProBarGrid } from '../theory/chordpro-bar-grid';
import type { ParsedSongLine } from '../theory/chordpro-parser';
import type { ChordVoicing } from '../types/music';
import { ChordDiagramSvg } from './ChordDiagramSvg';

interface ChordProSheetRendererProps {
  parsedLines: readonly ParsedSongLine[];
  capoFret: number;
  lyricFontSize: number;
  highContrast: boolean;
  uppercaseLyrics: boolean;
  zebraLines: boolean;
  barGrid: boolean;
  verseBlocks: boolean;
  isSongPlaying: boolean;
  activeCoords?: { lineIdx: number; segIdx: number };
  popupTarget: { chord: string; lineIdx: number; segIdx: number } | null;
  onTogglePopup: (target: { chord: string; lineIdx: number; segIdx: number } | null) => void;
  resolveVoicing: (symbol: string) => {
    voicing: ChordVoicing | null;
    allVoicings: ChordVoicing[];
    currentIndex: number;
  };
  onCycleVoicing: (symbol: string, delta: -1 | 1) => void;
  activeStrings: readonly [string, string, string, string];
  leftHanded: boolean;
  firstLineRef: RefObject<HTMLDivElement | null>;
  lastLineRef: RefObject<HTMLDivElement | null>;
}

const MONO_FONT_FAMILY =
  '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

/**
 * Отрисовывает текст песни с аккордами в обычном или табличном тактовом виде с подсветкой через строку.
 */
export function ChordProSheetRenderer({
  parsedLines,
  capoFret,
  lyricFontSize,
  highContrast,
  uppercaseLyrics,
  zebraLines,
  barGrid,
  verseBlocks,
  isSongPlaying,
  activeCoords,
  popupTarget,
  onTogglePopup,
  resolveVoicing,
  onCycleVoicing,
  activeStrings,
  leftHanded,
  firstLineRef,
  lastLineRef,
}: ChordProSheetRendererProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  const renderChordButton = (
    rawChord: string,
    lineIdx: number,
    segIdx: number,
    extraClassName = '-mx-1 px-1',
  ): ReactNode => {
    const displayChord = applyCapoToChord(rawChord, capoFret);
    const isCurrentChord =
      isSongPlaying &&
      activeCoords !== undefined &&
      activeCoords.lineIdx === lineIdx &&
      activeCoords.segIdx === segIdx;
    const isPopupOpenHere =
      popupTarget !== null && popupTarget.lineIdx === lineIdx && popupTarget.segIdx === segIdx;

    const { voicing, allVoicings, currentIndex } = isPopupOpenHere
      ? resolveVoicing(displayChord)
      : { voicing: null, allVoicings: [], currentIndex: 0 };

    return (
      <span className="relative inline-flex items-center">
        {isPopupOpenHere && voicing && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={`no-print absolute bottom-full left-0 mb-1.5 z-50 p-2 rounded border shadow-2xl flex flex-col items-center ${
              highContrast
                ? 'border-white bg-[#000000] text-[#ffffff]'
                : 'border-accent-purple bg-bg-secondary'
            }`}
          >
            <ChordDiagramSvg
              symbol={displayChord}
              voicing={voicing}
              tuningStrings={activeStrings}
              leftHanded={leftHanded}
              compact
              showLike
              highContrast={highContrast}
            />
            {allVoicings.length > 1 && (
              <div
                className={`mt-1.5 inline-flex items-center gap-2 font-code text-xs ${
                  highContrast ? 'text-[#ffffff]' : 'text-fg-primary'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onCycleVoicing(displayChord, -1)}
                  className={`p-0.5 rounded cursor-pointer ${
                    highContrast
                      ? 'bg-white/15 hover:bg-white/25'
                      : 'bg-bg-tertiary hover:text-accent-cyan'
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="font-bold">
                  {currentIndex + 1}/{allVoicings.length}
                </span>
                <button
                  type="button"
                  onClick={() => onCycleVoicing(displayChord, 1)}
                  className={`p-0.5 rounded cursor-pointer ${
                    highContrast
                      ? 'bg-white/15 hover:bg-white/25'
                      : 'bg-bg-tertiary hover:text-accent-cyan'
                  }`}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          style={{ fontSize: `${Math.max(11, lyricFontSize - 1)}px` }}
          onClick={(e) => {
            e.stopPropagation();
            onTogglePopup(isPopupOpenHere ? null : { chord: displayChord, lineIdx, segIdx });
          }}
          className={`font-code font-bold cursor-pointer rounded transition-colors print-chord-slot ${extraClassName} ${
            isCurrentChord
              ? 'bg-accent-green text-bg-primary shadow-sm'
              : highContrast
                ? 'text-[#8be9fd] hover:text-[#ffb86c]'
                : 'text-accent-cyan hover:text-accent-orange'
          }`}
        >
          {displayChord}
        </button>
      </span>
    );
  };

  const getZebraRowClass = (lyricCounter: number): string => {
    if (!zebraLines || lyricCounter % 2 === 1) return 'rounded px-1.5';
    return highContrast
      ? 'bg-white/10 rounded px-1.5 print-zebra-even'
      : 'bg-bg-tertiary/55 rounded px-1.5 print-zebra-even';
  };

  const gridRows = useMemo(
    () => (barGrid ? buildChordProBarGrid(parsedLines, 2) : []),
    [barGrid, parsedLines],
  );

  if (barGrid) {
    type GridBlock =
      | { kind: 'meta'; row: (typeof gridRows)[number] }
      | { kind: 'verse'; id: number; rows: Array<(typeof gridRows)[number]> };

    const blocks: GridBlock[] = [];
    for (const row of gridRows) {
      if (row.kind === 'empty') {
        continue;
      }
      if (row.kind === 'meta') {
        blocks.push({ kind: 'meta', row });
        continue;
      }
      const lastBlock = blocks.at(-1);
      if (lastBlock && lastBlock.kind === 'verse' && row.verseNumber === undefined) {
        lastBlock.rows.push(row);
      } else {
        blocks.push({ kind: 'verse', id: row.lineIdx, rows: Array.of(row) });
      }
    }

    const lastBlockIdx = blocks.length - 1;
    let lyricCounter = 0;

    return (
      <>
        {blocks.map((block, blockIdx) => {
          const isFirstBlock = blockIdx === 0;
          const isLastBlock = blockIdx === lastBlockIdx;

          if (block.kind === 'meta') {
            const row = block.row;
            const isTitle = row.metaKey === 'title';
            const isKey = row.metaKey === 'key';
            const localizedMetaKey = isKey ? t('viewer_meta_key_label') : row.metaKey;
            return (
              <div
                key={`grid-meta-${row.lineIdx}`}
                ref={isFirstBlock ? firstLineRef : isLastBlock ? lastLineRef : undefined}
                style={{
                  fontSize: `${isKey ? Math.max(11, lyricFontSize - 2) : lyricFontSize + 2}px`,
                }}
                className={`font-code px-1.5 ${
                  isKey
                    ? '-mt-2 opacity-85 font-medium print-lyric-text'
                    : 'font-bold print-meta-text'
                } ${highContrast ? 'text-[#ffffff]' : 'text-accent-purple'}`}
              >
                {isTitle ? row.metaValue : `[${localizedMetaKey}: ${row.metaValue}]`}
              </div>
            );
          }

          const verseWrapperClass = verseBlocks
            ? `rounded-md border px-1.5 py-0.5 print-verse-card ${blockIdx > 0 ? '!mt-1.5' : ''} ${
                highContrast
                  ? 'border-white/35 bg-transparent'
                  : 'border-border-subtle/80 bg-transparent'
              }`
            : blockIdx > 0
              ? 'mt-11 print-group-block'
              : '';

          return (
            <div
              key={`verse-card-${block.id}`}
              ref={isFirstBlock ? firstLineRef : isLastBlock ? lastLineRef : undefined}
              className={verseWrapperClass}
            >
              {block.rows.map((row) => {
                lyricCounter += 1;
                const zebraClass = getZebraRowClass(lyricCounter);

                if (row.kind === 'plain-lyric') {
                  return (
                    <div
                      key={`grid-plain-${row.lineIdx}`}
                      className={`grid ${
                        verseBlocks
                          ? 'grid-cols-[1.6rem_minmax(0,0.38fr)_1fr]'
                          : 'grid-cols-[minmax(0,0.38fr)_1fr]'
                      } items-start gap-1.5 leading-tight print-lyric-line print-bar-grid-row ${zebraClass}`}
                    >
                      {verseBlocks && (
                        <span
                          style={{ fontSize: `${lyricFontSize}px`, fontFamily: MONO_FONT_FAMILY }}
                          className="font-code font-bold text-fg-muted leading-tight self-start print-lyric-text"
                        >
                          {row.verseNumber !== undefined ? `${row.verseNumber}.` : ''}
                        </span>
                      )}
                      <span />
                      <span
                        style={{ fontSize: `${lyricFontSize}px`, fontFamily: MONO_FONT_FAMILY }}
                        className={`font-code whitespace-pre-wrap leading-tight print-lyric-text ${
                          uppercaseLyrics ? 'uppercase' : ''
                        } ${highContrast ? 'text-[#ffffff]' : 'text-fg-primary'}`}
                      >
                        {row.plainText}
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={`grid-bar-${row.lineIdx}`}
                    className={`grid ${
                      verseBlocks
                        ? 'grid-cols-[1.85rem_minmax(0,0.33fr)_1.12fr_0.93fr]'
                        : 'grid-cols-[minmax(0,0.37fr)_1.12fr_0.93fr]'
                    } items-start overflow-hidden leading-tight print-lyric-line print-bar-grid-row ${zebraClass}`}
                  >
                    {verseBlocks && (
                      <span className="inline-flex flex-col pr-1.5 leading-tight self-start">
                        <span className="h-4 leading-none print-chord-slot" />
                        <span
                          style={{ fontSize: `${lyricFontSize}px`, fontFamily: MONO_FONT_FAMILY }}
                          className="font-code font-bold text-fg-muted leading-tight print-lyric-text"
                        >
                          {row.verseNumber !== undefined ? `${row.verseNumber}.` : ''}
                        </span>
                      </span>
                    )}

                    {/* Затакт (слова до первого аккорда такта; whitespace-pre сохраняет пробелы справа и не переносит строку) */}
                    <span className="inline-flex flex-col items-end leading-tight">
                      <span className="h-4 leading-none print-chord-slot" />
                      <span
                        style={{ fontSize: `${lyricFontSize}px`, fontFamily: MONO_FONT_FAMILY }}
                        className={`font-code whitespace-pre text-right leading-tight print-lyric-text print-lead-in-text ${
                          uppercaseLyrics ? 'uppercase' : ''
                        } ${highContrast ? 'text-[#ffffff]' : 'text-fg-primary'}`}
                      >
                        {row.leadInText ?? ''}
                      </span>
                    </span>

                    {/* Колонки тактов с аккордами строго над первыми буквами слогов */}
                    {row.cells.map((cell, cellIdx) => {
                      const hasHyphenBreakAtEnd =
                        cell.items.length > 1 && (cell.items.at(-1)?.text.endsWith('-') ?? false);

                      return (
                        <div
                          key={`cell-${row.lineIdx}-${cellIdx}`}
                          className={`flex items-start min-w-0 overflow-hidden pr-3.5 leading-tight print-lyric-line ${
                            hasHyphenBreakAtEnd ? 'justify-between' : ''
                          }`}
                        >
                          {cell.items.map((item) => {
                            const isShortToken = item.text.trim().length <= 5;
                            return (
                              <span
                                key={`ci-${item.lineIdx}-${item.segIdx}`}
                                className={`inline-flex flex-col items-start min-w-0 leading-tight print-lyric-line ${
                                  isShortToken ? 'shrink-0' : 'shrink'
                                }`}
                              >
                                <span className="h-4 flex items-center justify-start leading-none print-chord-slot">
                                  {item.chord.length > 0 &&
                                    renderChordButton(
                                      item.chord,
                                      item.lineIdx,
                                      item.segIdx,
                                      'px-0',
                                    )}
                                </span>
                                <span
                                  style={{
                                    fontSize: `${lyricFontSize}px`,
                                    fontFamily: MONO_FONT_FAMILY,
                                  }}
                                  className={`font-code whitespace-pre-wrap leading-tight print-lyric-text ${
                                    uppercaseLyrics ? 'uppercase' : ''
                                  } ${highContrast ? 'text-[#ffffff]' : 'text-fg-primary'}`}
                                >
                                  {item.text || ' '}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        })}
      </>
    );
  }

  let lastNonEmptyLineIdx = parsedLines.length - 1;
  while (lastNonEmptyLineIdx >= 0 && parsedLines.at(lastNonEmptyLineIdx)?.type === 'empty') {
    lastNonEmptyLineIdx -= 1;
  }
  const visibleLines = parsedLines.slice(0, lastNonEmptyLineIdx + 1);

  if (verseBlocks) {
    type StandardBlock =
      | { kind: 'meta'; line: ParsedSongLine; lineIdx: number }
      | {
          kind: 'verse';
          verseNumber: number;
          lines: Array<{ line: ParsedSongLine; lineIdx: number }>;
        };

    const stdBlocks: StandardBlock[] = [];
    let nextVerseNum = 1;
    let startNewVerse = true;

    for (let lineIdx = 0; lineIdx < visibleLines.length; lineIdx += 1) {
      const line = visibleLines.at(lineIdx);
      if (!line) continue;

      if (line.type === 'empty') {
        startNewVerse = true;
        continue;
      }
      if (line.type === 'meta') {
        stdBlocks.push({ kind: 'meta', line, lineIdx });
        continue;
      }

      const lastBlock = stdBlocks.at(-1);
      if (lastBlock && lastBlock.kind === 'verse' && !startNewVerse) {
        lastBlock.lines.push({ line, lineIdx });
      } else {
        stdBlocks.push({
          kind: 'verse',
          verseNumber: nextVerseNum,
          lines: Array.of({ line, lineIdx }),
        });
        nextVerseNum += 1;
        startNewVerse = false;
      }
    }

    const lastBlockIdx = stdBlocks.length - 1;
    let lyricCounter = 0;

    return (
      <>
        {stdBlocks.map((block, blockIdx) => {
          const isFirstBlock = blockIdx === 0;
          const isLastBlock = blockIdx === lastBlockIdx;

          if (block.kind === 'meta') {
            const { line, lineIdx } = block;
            const isTitle = line.metaKey === 'title';
            const isKey = line.metaKey === 'key';
            const localizedMetaKey = isKey ? t('viewer_meta_key_label') : line.metaKey;
            return (
              <div
                key={`meta-${lineIdx}`}
                ref={isFirstBlock ? firstLineRef : isLastBlock ? lastLineRef : undefined}
                style={{
                  fontSize: `${isKey ? Math.max(11, lyricFontSize - 2) : lyricFontSize + 2}px`,
                }}
                className={`font-code px-1.5 ${
                  isKey
                    ? '-mt-2 opacity-85 font-medium print-lyric-text'
                    : 'font-bold print-meta-text'
                } ${highContrast ? 'text-[#ffffff]' : 'text-accent-purple'}`}
              >
                {isTitle ? line.metaValue : `[${localizedMetaKey}: ${line.metaValue}]`}
              </div>
            );
          }

          return (
            <div
              key={`std-verse-${block.verseNumber}`}
              ref={isFirstBlock ? firstLineRef : isLastBlock ? lastLineRef : undefined}
              className={`rounded-md border px-1.5 py-0.5 print-verse-card ${
                blockIdx > 0 ? '!mt-1.5' : ''
              } ${
                highContrast
                  ? 'border-white/35 bg-transparent'
                  : 'border-border-subtle/80 bg-transparent'
              }`}
            >
              {block.lines.map(({ line, lineIdx }, idxInVerse) => {
                lyricCounter += 1;
                const zebraClass = getZebraRowClass(lyricCounter);

                const lineHasAnyChord = line.segments.some((s) => Boolean(s.chord));
                return (
                  <div
                    key={`lyric-${lineIdx}`}
                    className={`grid grid-cols-[1.6rem_1fr] items-start gap-x-1.5 leading-relaxed print-lyric-line ${zebraClass}`}
                  >
                    <span className="inline-flex flex-col self-start leading-relaxed">
                      {lineHasAnyChord && <span className="h-5 print-chord-slot" />}
                      <span
                        style={{ fontSize: `${lyricFontSize}px`, fontFamily: MONO_FONT_FAMILY }}
                        className="font-code font-bold text-fg-muted leading-relaxed print-lyric-text"
                      >
                        {idxInVerse === 0 ? `${block.verseNumber}.` : ''}
                      </span>
                    </span>

                    <div className="flex flex-wrap items-end leading-relaxed print-lyric-line">
                      {line.segments.map((seg, segIdx) => (
                        <span
                          key={`seg-${segIdx}`}
                          className="inline-flex flex-col print-lyric-line"
                        >
                          {lineHasAnyChord && (
                            <span className="h-5 flex items-center print-chord-slot">
                              {seg.chord && renderChordButton(seg.chord, lineIdx, segIdx)}
                            </span>
                          )}
                          <span
                            style={{ fontSize: `${lyricFontSize}px`, fontFamily: MONO_FONT_FAMILY }}
                            className={`font-code whitespace-pre print-lyric-text ${
                              uppercaseLyrics ? 'uppercase' : ''
                            } ${highContrast ? 'text-[#ffffff]' : 'text-fg-primary'}`}
                          >
                            {seg.text || ' '}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </>
    );
  }

  const firstContentLineIdx = visibleLines.findIndex((l) => l.type !== 'empty');
  let lyricCounter = 0;

  return (
    <>
      {visibleLines.map((line, lineIdx) => {
        const isFirstLine = lineIdx === firstContentLineIdx;
        const isLastLine = lineIdx === visibleLines.length - 1;

        if (line.type === 'empty') {
          if (firstContentLineIdx === -1 || lineIdx < firstContentLineIdx) {
            return null;
          }
          return <div key={`empty-${lineIdx}`} className="h-10 print-empty-line" />;
        }

        if (line.type === 'meta') {
          const isTitle = line.metaKey === 'title';
          const isKey = line.metaKey === 'key';
          const localizedMetaKey = isKey ? t('viewer_meta_key_label') : line.metaKey;
          return (
            <div
              key={`meta-${lineIdx}`}
              ref={isFirstLine ? firstLineRef : isLastLine ? lastLineRef : undefined}
              style={{
                fontSize: `${isKey ? Math.max(11, lyricFontSize - 2) : lyricFontSize + 2}px`,
              }}
              className={`font-code px-1.5 ${
                isKey
                  ? '-mt-2 opacity-85 font-medium print-lyric-text'
                  : 'font-bold print-meta-text'
              } ${highContrast ? 'text-[#ffffff]' : 'text-accent-purple'}`}
            >
              {isTitle ? line.metaValue : `[${localizedMetaKey}: ${line.metaValue}]`}
            </div>
          );
        }

        lyricCounter += 1;
        const zebraClass = getZebraRowClass(lyricCounter);

        return (
          <div
            key={`lyric-${lineIdx}`}
            ref={isFirstLine ? firstLineRef : isLastLine ? lastLineRef : undefined}
            className={`flex flex-wrap items-end leading-relaxed print-lyric-line ${zebraClass}`}
          >
            {line.segments.map((seg, segIdx) => (
              <span key={`seg-${segIdx}`} className="inline-flex flex-col print-lyric-line">
                <span className="h-5 flex items-center print-chord-slot">
                  {seg.chord && renderChordButton(seg.chord, lineIdx, segIdx)}
                </span>
                <span
                  style={{ fontSize: `${lyricFontSize}px`, fontFamily: MONO_FONT_FAMILY }}
                  className={`font-code whitespace-pre print-lyric-text ${
                    uppercaseLyrics ? 'uppercase' : ''
                  } ${highContrast ? 'text-[#ffffff]' : 'text-fg-primary'}`}
                >
                  {seg.text || ' '}
                </span>
              </span>
            ))}
          </div>
        );
      })}
    </>
  );
}
