import { Chord, Note } from '@tonaljs/tonal';
import { Download, Heart } from 'lucide-react';
import { type MouseEvent, type ReactNode, useRef } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { useAppStore } from '../store/use-app-store';
import { formatCompactChordSymbol } from '../theory/chord-catalog';
import { describeChordFullName } from '../theory/chord-substitutions';
import { getChromaAtFret } from '../theory/fretboard-math';
import type { ChordVoicing, TuningId } from '../types/music';

interface ChordDiagramSvgProps {
  symbol: string;
  voicing: ChordVoicing;
  tuningStrings: readonly [string, string, string, string];
  overrideTuningId?: TuningId;
  leftHanded?: boolean;
  compact?: boolean;
  ultraCompact?: boolean;
  tightPrintLayout?: boolean;
  showLike?: boolean;
  showExportSvg?: boolean;
  highContrast?: boolean;
}

/**
 * Отрисовывает минималистичную SVG-диаграмму аккорда со встроенным лайком и корректным экспортом в SVG.
 */
export function ChordDiagramSvg({
  symbol,
  voicing,
  tuningStrings,
  overrideTuningId,
  leftHanded = false,
  compact = false,
  ultraCompact = false,
  tightPrintLayout = false,
  showLike = true,
  showExportSvg = false,
  highContrast = false,
}: ChordDiagramSvgProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const currentTuningId = useAppStore((s) => s.tuningId);
  const favorites = useAppStore((s) => s.favorites);
  const toggleFavoriteChord = useAppStore((s) => s.toggleFavoriteChord);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fullChordTip = describeChordFullName(symbol, locale);
  const displaySymbol = formatCompactChordSymbol(symbol);

  const effectiveTuningId = overrideTuningId ?? currentTuningId;
  const favId = `${symbol}_${effectiveTuningId}_${voicing.frets.join('-')}`;
  const isFav = favorites.some((f) => f.id === favId);

  const isTightUltra = ultraCompact && tightPrintLayout;
  const fretLabelDigits = voicing.baseFret > 1 ? String(voicing.baseFret).length : 0;
  const padLeft = isTightUltra
    ? fretLabelDigits >= 2
      ? 20
      : fretLabelDigits === 1
        ? 14
        : 5
    : ultraCompact
      ? 22
      : compact
        ? 24
        : 30;
  const padRight = isTightUltra ? 5 : padLeft;
  const gridWidth = isTightUltra ? 36 : ultraCompact ? 50 : compact ? 68 : 90;
  const width = isTightUltra
    ? padLeft + gridWidth + padRight
    : ultraCompact
      ? 90
      : compact
        ? 114
        : 148;
  const height = ultraCompact ? 106 : compact ? 142 : 182;
  const padTop = ultraCompact ? 20 : compact ? 28 : 36;
  const gridHeight = ultraCompact ? 68 : compact ? 88 : 116;
  const fretCount = 4;

  const stringSpacing = gridWidth / 3;
  const fretSpacing = gridHeight / fretCount;
  const displayOrder = leftHanded ? Array.of(3, 2, 1, 0) : Array.of(0, 1, 2, 3);

  const baseSymbol = (symbol.split('/').at(0) ?? symbol)
    .replace(/m\((?:maj7|M7)\)/g, 'mMaj7')
    .replace(/\((maj7|M7|add9|add4|add2|b9|#9|b5|#5|b13|#11)\)/g, '$1');
  const parsedTonic = Chord.get(baseSymbol).tonic;
  const rootChroma = parsedTonic ? Note.chroma(parsedTonic) : undefined;
  const isStringRoot = (stringIdx: number, fret: number): boolean => {
    if (rootChroma === undefined || fret < 0) return false;
    const openNote = tuningStrings[stringIdx] ?? 'C4';
    return getChromaAtFret(openNote, fret) === rootChroma;
  };

  const handlePlay = (): void => {
    void ukuleleSynth.playChordVoicing(voicing.frets, tuningStrings, 'down', 0.025);
  };

  const handleLikeClick = (e: MouseEvent<HTMLButtonElement>): void => {
    e.stopPropagation();
    toggleFavoriteChord({
      id: favId,
      symbol,
      tuningId: effectiveTuningId,
      frets: voicing.frets,
      createdAt: Date.now(),
    });
  };

  /**
   * Сериализует SVG с подстановкой реальных цветов вместо CSS-переменных, чтобы файл корректно открывался автономно.
   */
  const handleDownloadSvg = (e: MouseEvent<HTMLButtonElement>): void => {
    e.stopPropagation();
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.removeAttribute('class');

    const titleNode = clone.querySelector('text.svg-export-only-title');
    if (titleNode) {
      titleNode.setAttribute('fill', '#1f2328');
    }

    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(clone);

    // Удаляем любые дубликаты xmlns, которые мог добавить XMLSerializer, и ставим один валидный
    source = source.replace(/^<svg\b[^>]*>/i, (openTag) => {
      const cleanedAttrs = openTag
        .slice(4, -1)
        .replace(/\s+xmlns(?::[a-zA-Z0-9_-]+)?="[^"]*"/gi, '');
      return `<svg xmlns="http://www.w3.org/2000/svg"${cleanedAttrs}>`;
    });

    source = source
      .replace(/var\(--fg-primary\)/g, '#1f2328')
      .replace(/var\(--fg-muted\)/g, '#57606a')
      .replace(/var\(--border-strong\)/g, '#8c959f')
      .replace(/var\(--accent-cyan\)/g, '#0550ae')
      .replace(/var\(--accent-purple\)/g, '#6639ba')
      .replace(/var\(--accent-green\)/g, '#116329')
      .replace(/var\(--accent-red\)/g, '#cf222e')
      .replace(/var\(--accent-orange\)/g, '#953800')
      .replace(
        /class="fill-bg-primary[^"]*"/g,
        'fill="#ffffff" font-family="monospace" font-size="9" font-weight="bold"',
      )
      .replace(
        /class="fill-fg-muted[^"]*"/g,
        'fill="#57606a" font-family="monospace" font-size="9"',
      )
      .replace(
        /class="fill-accent-orange[^"]*"/g,
        'fill="#953800" font-family="monospace" font-size="10" font-weight="bold"',
      )
      .replace(
        /class="fill-accent-red[^"]*"/g,
        'fill="#cf222e" font-family="monospace" font-size="10" font-weight="bold"',
      );

    const blob = new Blob(Array.of(source), { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${symbol.replace(/\//g, '-')}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getStringX = (visualIdx: number): number => padLeft + visualIdx * stringSpacing;
  return (
    <div
      onClick={handlePlay}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter') handlePlay();
      }}
      data-tip={fullChordTip}
      className={`group relative inline-flex flex-col items-center rounded border cursor-pointer select-none print-bw-clean ${
        highContrast
          ? 'border-white/40 bg-[#000000] text-[#ffffff] hover:border-white'
          : 'border-border-subtle bg-bg-secondary hover:border-accent-purple'
      } ${ultraCompact ? 'p-1' : 'p-2'}`}
    >
      {(showLike || showExportSvg) && (
        <div className="no-print absolute top-1 right-1 flex items-center gap-0.5 z-10">
          {showExportSvg && (
            <button
              type="button"
              onClick={handleDownloadSvg}
              title="Download .svg"
              className={`p-0.5 rounded cursor-pointer ${
                highContrast
                  ? 'text-white/70 hover:text-white'
                  : 'text-fg-muted hover:text-accent-cyan'
              }`}
            >
              <Download className="w-3 h-3" />
            </button>
          )}
          {showLike && (
            <button
              type="button"
              onClick={handleLikeClick}
              title={isFav ? 'Убрать из любимых' : 'В любимые аккорды'}
              className={`p-0.5 rounded cursor-pointer ${
                highContrast
                  ? isFav
                    ? 'text-white'
                    : 'text-white/65 hover:text-white'
                  : isFav
                    ? 'text-accent-pink'
                    : 'text-fg-muted hover:text-accent-pink'
              }`}
            >
              <Heart className="w-3 h-3" fill={isFav ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      )}

      <span
        className={`font-code font-bold leading-none print-chord-diagram-title ${
          highContrast ? 'text-[#ffffff]' : 'text-accent-cyan group-hover:text-accent-purple'
        } ${
          ultraCompact
            ? 'text-[11px] mb-0'
            : compact
              ? displaySymbol.length >= 7
                ? 'text-[11px] -mb-2 pr-6'
                : 'text-xs sm:text-sm -mb-2'
              : 'text-xs sm:text-sm -mb-3'
        }`}
      >
        {displaySymbol}
      </span>

      <svg
        ref={svgRef}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
      >
        {/* Заголовок аккорда внутри самого SVG для автономного скачивания */}
        <text
          x={padLeft + gridWidth / 2}
          y={11}
          textAnchor="middle"
          fill="transparent"
          className="svg-export-only-title"
          fontFamily="monospace"
          fontSize="11"
          fontWeight="bold"
        >
          {displaySymbol}
        </text>

        {voicing.baseFret > 1 &&
          (() => {
            const leftmostStringIdx = displayOrder.at(0) ?? 0;
            const hasLeftmostDot = voicing.frets[leftmostStringIdx] === voicing.baseFret;
            const hasLeftmostBarre =
              voicing.barreFret === voicing.baseFret &&
              voicing.barreFromString !== null &&
              voicing.barreToString !== null &&
              (displayOrder.indexOf(voicing.barreFromString) === 0 ||
                displayOrder.indexOf(voicing.barreToString) === 0);
            const dotRadius = isTightUltra ? 4.8 : ultraCompact ? 5 : compact ? 6.8 : 8.5;
            const fretLabelOffset =
              hasLeftmostDot || hasLeftmostBarre ? Math.round(dotRadius + 2) : 4;

            return (
              <text
                x={padLeft - fretLabelOffset}
                y={padTop + fretSpacing * 0.65}
                textAnchor="end"
                className="fill-accent-orange font-code text-[9px] font-bold print-base-fret"
              >
                {voicing.baseFret}
              </text>
            );
          })()}

        <line
          x1={padLeft}
          y1={padTop}
          x2={padLeft + gridWidth}
          y2={padTop}
          stroke="var(--fg-primary)"
          strokeWidth={voicing.baseFret === 1 ? 3 : 1.2}
        />

        {Array.of(1, 2, 3, 4).map((fretIdx) => (
          <line
            key={fretIdx}
            x1={padLeft}
            y1={padTop + fretIdx * fretSpacing}
            x2={padLeft + gridWidth}
            y2={padTop + fretIdx * fretSpacing}
            stroke="var(--border-strong)"
            strokeWidth={1}
          />
        ))}

        {displayOrder.map((actualStringIdx, visualIdx) => {
          const x = getStringX(visualIdx);
          const fret = voicing.frets[actualStringIdx] ?? 0;
          const stringLabel = (tuningStrings[actualStringIdx] ?? '').replace(/\d+/, '');

          return (
            <g key={actualStringIdx}>
              <line
                x1={x}
                y1={padTop}
                x2={x}
                y2={padTop + gridHeight}
                stroke="var(--fg-muted)"
                strokeWidth={1.2}
              />
              {fret === 0 && (
                <circle
                  cx={x}
                  cy={padTop - 6}
                  r={2.6}
                  fill={isStringRoot(actualStringIdx, 0) ? 'var(--accent-orange)' : 'none'}
                  stroke={
                    isStringRoot(actualStringIdx, 0)
                      ? 'var(--accent-orange)'
                      : 'var(--accent-green)'
                  }
                  strokeWidth={1.3}
                />
              )}
              {fret < 0 && (
                <g
                  stroke="var(--accent-red)"
                  strokeWidth={1.35}
                  strokeLinecap="round"
                  opacity={0.75}
                >
                  <line x1={x - 2.6} y1={padTop - 8.6} x2={x + 2.6} y2={padTop - 3.4} />
                  <line x1={x + 2.6} y1={padTop - 8.6} x2={x - 2.6} y2={padTop - 3.4} />
                </g>
              )}
              <text
                x={x}
                y={padTop + gridHeight + 10}
                textAnchor="middle"
                className="fill-fg-muted font-code text-[8px]"
              >
                {stringLabel}
              </text>
            </g>
          );
        })}

        {voicing.barreFret !== null &&
          voicing.barreFromString !== null &&
          voicing.barreToString !== null &&
          (() => {
            const visFrom = displayOrder.indexOf(voicing.barreFromString);
            const visTo = displayOrder.indexOf(voicing.barreToString);
            const minX = getStringX(Math.min(visFrom, visTo));
            const maxX = getStringX(Math.max(visFrom, visTo));
            const relFret = voicing.barreFret - voicing.baseFret + 1;
            const cy = padTop + (relFret - 0.5) * fretSpacing;
            const r = isTightUltra ? 4.8 : ultraCompact ? 5 : compact ? 6.8 : 8.5;

            return (
              <rect
                x={minX - r}
                y={cy - r}
                width={maxX - minX + r * 2}
                height={r * 2}
                rx={r}
                fill="var(--accent-purple)"
                opacity={0.9}
              />
            );
          })()}

        {displayOrder.map((actualStringIdx, visualIdx) => {
          const fret = voicing.frets[actualStringIdx] ?? 0;
          if (fret <= 0) return null;

          const relFret = fret - voicing.baseFret + 1;
          if (relFret < 1 || relFret > fretCount) return null;

          const x = getStringX(visualIdx);
          const y = padTop + (relFret - 0.5) * fretSpacing;
          const finger = voicing.fingers[actualStringIdx] ?? 0;
          const isBarreNote = voicing.barreFret === fret;
          const isRootDot = isStringRoot(actualStringIdx, fret);
          const r = isTightUltra ? 4.8 : ultraCompact ? 5 : compact ? 6.8 : 8.5;

          return (
            <g key={`dot-${actualStringIdx}`}>
              {isBarreNote && isRootDot ? (
                <g style={{ transformOrigin: `${x}px ${y}px` }} className="print-barre-root-group">
                  <circle
                    cx={x}
                    cy={y}
                    r={r + 1.5}
                    fill="none"
                    stroke="none"
                    className="print-barre-root-outer"
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={r}
                    fill="none"
                    stroke="none"
                    className="print-barre-root-white"
                  />
                  <circle cx={x} cy={y} r={r - 1.3} fill="var(--accent-orange)" />
                </g>
              ) : (
                !isBarreNote && (
                  <circle
                    cx={x}
                    cy={y}
                    r={r}
                    fill={isRootDot ? 'var(--accent-orange)' : 'var(--accent-cyan)'}
                  />
                )
              )}
              {!isRootDot && (
                <circle
                  cx={x}
                  cy={y}
                  r={ultraCompact ? 2.7 : 3.6}
                  fill="transparent"
                  className="print-nonroot-inner-dot"
                />
              )}
              {!ultraCompact && finger > 0 && (
                <text
                  x={x}
                  y={y + 3}
                  textAnchor="middle"
                  className="fill-bg-primary font-code text-[9px] font-bold"
                >
                  {finger}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
