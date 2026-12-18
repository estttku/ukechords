import type { ReactNode } from 'react';
import { useAppStore } from '../store/use-app-store';
import { getNoteAtFret } from '../theory/fretboard-math';

export interface HighlightedFretNote {
  stringIndex: number;
  fret: number;
  label: string;
  isRoot?: boolean;
  isOverlayTarget?: boolean;
  isPlaying?: boolean;
  isSamePitchInBox?: boolean;
}

interface LongFretboardSvgProps {
  tuningStrings: readonly [string, string, string, string];
  fretCount?: number;
  leftHanded?: boolean;
  selectedFrets?: readonly [number, number, number, number];
  highlightedNotes?: HighlightedFretNote[];
  onToggleFret?: (stringIndex: number, fret: number) => void;
}

/**
 * Отрисовывает горизонтальный интерактивный гриф укулеле (12-15 ладов) в стиле IDE.
 */
export function LongFretboardSvg({
  tuningStrings,
  fretCount = 12,
  leftHanded = false,
  selectedFrets,
  highlightedNotes = [],
  onToggleFret,
}: LongFretboardSvgProps): ReactNode {
  const uiFontScale = useAppStore((s) => s.uiFontScale);
  const fretFontPx = Math.round((10 * uiFontScale) / 100);
  const nutWidth = 42;
  const fretWidth = 54;
  const height = 146;
  const topMargin = 24;
  const bottomMargin = 24;
  const boardHeight = height - topMargin - bottomMargin;
  const totalWidth = nutWidth + fretCount * fretWidth + 16;

  // Сверху вниз отображаем от 1-й струны (A) к 4-й (G) — классическая табулатурная развёртка
  const stringRowOrder = Array.of(3, 2, 1, 0);
  const rowSpacing = boardHeight / 3;
  const fretMarkers = Array.of(3, 5, 7, 10, 12, 15);

  const getFretX = (fret: number): number => {
    if (!leftHanded) {
      return fret === 0 ? nutWidth * 0.5 : nutWidth + (fret - 0.5) * fretWidth;
    }
    const rightNutX = totalWidth - nutWidth;
    return fret === 0 ? rightNutX + nutWidth * 0.5 : rightNutX - (fret - 0.5) * fretWidth;
  };

  return (
    <div className="w-full overflow-x-auto border border-border-subtle rounded bg-bg-secondary p-2">
      <svg
        width={totalWidth}
        height={height}
        viewBox={`0 0 ${totalWidth} ${height}`}
        className="select-none"
      >
        {/* Точки разметки ладов (3, 5, 7, 10, 12, 15) */}
        {Array.from({ length: fretCount }, (_, idx) => idx + 1).map((fretNum) => {
          const cx = getFretX(fretNum);
          const hasSingleDot = fretMarkers.includes(fretNum) && fretNum !== 12;
          const hasDoubleDot = fretNum === 12;

          return (
            <g key={`fret-bg-${fretNum}`}>
              <text
                x={cx}
                y={14}
                textAnchor="middle"
                style={{ fontSize: `${fretFontPx}px` }}
                className="fill-fg-muted font-code"
              >
                {fretNum}
              </text>
              {hasSingleDot && (
                <circle
                  cx={cx}
                  cy={topMargin + boardHeight / 2}
                  r={4.5}
                  fill="var(--border-subtle)"
                />
              )}
              {hasDoubleDot && (
                <>
                  <circle
                    cx={cx}
                    cy={topMargin + boardHeight * 0.25}
                    r={4.5}
                    fill="var(--border-subtle)"
                  />
                  <circle
                    cx={cx}
                    cy={topMargin + boardHeight * 0.75}
                    r={4.5}
                    fill="var(--border-subtle)"
                  />
                </>
              )}
            </g>
          );
        })}

        {/* Порожек и ладовые порожки */}
        {Array.from({ length: fretCount + 1 }, (_, fretIdx) => {
          const lineX = !leftHanded
            ? nutWidth + fretIdx * fretWidth
            : totalWidth - nutWidth - fretIdx * fretWidth;
          return (
            <line
              key={`fret-line-${fretIdx}`}
              x1={lineX}
              y1={topMargin}
              x2={lineX}
              y2={topMargin + boardHeight}
              stroke={fretIdx === 0 ? 'var(--fg-primary)' : 'var(--border-strong)'}
              strokeWidth={fretIdx === 0 ? 4 : 1.2}
            />
          );
        })}

        {/* Линии 4 струн и названия открытых нот */}
        {stringRowOrder.map((actualStringIdx, rowIdx) => {
          const y = topMargin + rowIdx * rowSpacing;
          const openName = tuningStrings[actualStringIdx] ?? 'C4';
          const labelX = !leftHanded ? 16 : totalWidth - 16;

          return (
            <g key={`str-row-${actualStringIdx}`}>
              <text
                x={labelX}
                y={y + 3.5}
                textAnchor="middle"
                className="fill-accent-purple font-code text-xs font-bold"
              >
                {openName.replace(/\d+/, '')}
              </text>
              <line
                x1={!leftHanded ? nutWidth : 16}
                y1={y}
                x2={!leftHanded ? totalWidth - 16 : totalWidth - nutWidth}
                y2={y}
                stroke="var(--fg-muted)"
                strokeWidth={1.5}
              />
            </g>
          );
        })}

        {/* Интерактивные ячейки ладов для кликов */}
        {onToggleFret &&
          stringRowOrder.map((actualStringIdx, rowIdx) => {
            const y = topMargin + rowIdx * rowSpacing;
            return Array.from({ length: fretCount + 1 }, (_, fretNum) => {
              const cx = getFretX(fretNum);
              const isSelected = selectedFrets?.[actualStringIdx] === fretNum;
              const noteLabel = getNoteAtFret(
                tuningStrings[actualStringIdx] ?? 'C4',
                fretNum,
                false,
              ).replace(/\d+/, '');

              return (
                <g
                  key={`cell-${actualStringIdx}-${fretNum}`}
                  onClick={() => onToggleFret(actualStringIdx, fretNum)}
                  className="cursor-pointer group"
                >
                  <rect
                    x={cx - fretWidth * 0.42}
                    y={y - 12}
                    width={fretWidth * 0.84}
                    height={24}
                    fill="transparent"
                  />
                  {isSelected ? (
                    <>
                      <circle cx={cx} cy={y} r={10.5} fill="var(--accent-green)" />
                      <text
                        x={cx}
                        y={y + 3.5}
                        textAnchor="middle"
                        className="fill-bg-primary font-code text-[10px] font-bold"
                      >
                        {noteLabel}
                      </text>
                    </>
                  ) : (
                    <circle
                      cx={cx}
                      cy={y}
                      r={8.5}
                      fill="var(--bg-tertiary)"
                      className="opacity-0 group-hover:opacity-80"
                    />
                  )}
                </g>
              );
            });
          })}

        {/* Подсветка нот гамм и арпеджио с плавным затуханием при проигрывании */}
        {highlightedNotes.map((item) => {
          const rowIdx = stringRowOrder.indexOf(item.stringIndex);
          if (rowIdx < 0) return null;
          const y = topMargin + rowIdx * rowSpacing;
          const cx = getFretX(item.fret);
          const baseFill = item.isRoot ? 'var(--accent-orange)' : 'var(--accent-cyan)';
          const activeFill = item.isPlaying
            ? 'var(--accent-green)'
            : item.isSamePitchInBox
              ? 'var(--accent-pink)'
              : baseFill;

          const strokeColor = item.isPlaying ? 'var(--fg-primary)' : 'none';
          const strokeW = item.isPlaying ? 2.2 : 0;

          return (
            <g key={`hl-${item.stringIndex}-${item.fret}`}>
              {item.isOverlayTarget && !item.isPlaying && (
                <circle
                  cx={cx}
                  cy={y}
                  r={14}
                  fill="none"
                  stroke="var(--accent-green)"
                  strokeWidth={2}
                />
              )}
              <circle
                cx={cx}
                cy={y}
                r={item.isPlaying ? 13 : 10.5}
                fill={activeFill}
                stroke={strokeColor}
                strokeWidth={strokeW}
                style={{
                  transition: item.isSamePitchInBox || item.isPlaying ? 'none' : 'r 550ms ease-out',
                }}
              />
              <text
                x={cx}
                y={y + 3.5}
                textAnchor="middle"
                className="fill-bg-primary font-code text-[10px] font-bold"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
