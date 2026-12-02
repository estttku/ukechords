import { Download, Heart } from 'lucide-react';
import { type MouseEvent, type ReactNode, useRef } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { useAppStore } from '../store/use-app-store';
import type { ChordVoicing, TuningId } from '../types/music';

interface ChordDiagramSvgProps {
  symbol: string;
  voicing: ChordVoicing;
  tuningStrings: readonly [string, string, string, string];
  overrideTuningId?: TuningId;
  leftHanded?: boolean;
  compact?: boolean;
  ultraCompact?: boolean;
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
  showLike = true,
  showExportSvg = false,
  highContrast = false,
}: ChordDiagramSvgProps): ReactNode {
  const currentTuningId = useAppStore((s) => s.tuningId);
  const favorites = useAppStore((s) => s.favorites);
  const toggleFavoriteChord = useAppStore((s) => s.toggleFavoriteChord);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const effectiveTuningId = overrideTuningId ?? currentTuningId;
  const favId = `${symbol}_${effectiveTuningId}_${voicing.frets.join('-')}`;
  const isFav = favorites.some((f) => f.id === favId);

  const width = ultraCompact ? 90 : compact ? 114 : 148;
  const height = ultraCompact ? 106 : compact ? 142 : 182;
  const padLeft = ultraCompact ? 22 : compact ? 24 : 30;
  const padTop = ultraCompact ? 20 : compact ? 28 : 36;
  const gridWidth = ultraCompact ? 50 : compact ? 68 : 90;
  const gridHeight = ultraCompact ? 68 : compact ? 88 : 116;
  const fretCount = 4;

  const stringSpacing = gridWidth / 3;
  const fretSpacing = gridHeight / fretCount;
  const displayOrder = leftHanded ? Array.of(3, 2, 1, 0) : Array.of(0, 1, 2, 3);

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
      title={`Play ${symbol}`}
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
        className={`font-code font-bold print-chord-diagram-title ${
          highContrast ? 'text-[#ffffff]' : 'text-accent-cyan group-hover:text-accent-purple'
        } ${ultraCompact ? 'text-[11px] mb-0' : 'text-xs sm:text-sm mb-0.5'}`}
      >
        {symbol}
      </span>

      <svg
        ref={svgRef}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
      >
        <title>{symbol}</title>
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
          {symbol}
        </text>

        {voicing.baseFret > 1 && (
          <text
            x={padLeft - 5}
            y={padTop + fretSpacing * 0.65}
            textAnchor="end"
            className="fill-accent-orange font-code text-[9px] font-bold"
          >
            {voicing.baseFret}fr
          </text>
        )}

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
                  fill="none"
                  stroke="var(--accent-green)"
                  strokeWidth={1.3}
                />
              )}
              {fret < 0 && (
                <text
                  x={x}
                  y={padTop - 4}
                  textAnchor="middle"
                  className="fill-accent-red font-code text-[9px] font-bold"
                >
                  ×
                </text>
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
            const r = ultraCompact ? 5 : compact ? 6.8 : 8.5;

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
          const r = ultraCompact ? 5 : compact ? 6.8 : 8.5;

          return (
            <g key={`dot-${actualStringIdx}`}>
              {!isBarreNote && <circle cx={x} cy={y} r={r} fill="var(--accent-cyan)" />}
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
