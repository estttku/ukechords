import { Chord, Note } from '@tonaljs/tonal';
import { type ReactNode, useMemo, useState } from 'react';
import { useAppStore } from '../store/use-app-store';

interface CircleOfFifthsSvgProps {
  selectedTonic: string;
  selectedMode: 'major' | 'minor';
  highlightedChords?: readonly string[];
  previewChords?: readonly string[];
  onSelectTonicAndMode?: (tonic: string, mode: 'major' | 'minor') => void;
}

const FIFTHS_MAJOR = Array.of('C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F');
const FIFTHS_MINOR = Array.of(
  'Am',
  'Em',
  'Bm',
  'F#m',
  'C#m',
  'G#m',
  'Ebm',
  'Bbm',
  'Fm',
  'Cm',
  'Gm',
  'Dm',
);

/**
 * Приводит аккорд прогрессии к базовому узлу круга (мажор или минор по тонике).
 */
function resolveCircleTarget(symbol: string): { chroma: number; isMinor: boolean } | null {
  const base = symbol.split('/').at(0) ?? symbol;
  const parsed = Chord.get(base);
  if (parsed.empty || !parsed.tonic) return null;
  const chroma = Note.chroma(parsed.tonic);
  if (chroma === undefined) return null;
  const isMinor = parsed.quality === 'Minor' || parsed.quality === 'Diminished';
  return { chroma, isMinor };
}

/**
 * Отрисовывает интерактивный кварто-квинтовый круг с подсветкой тоники, параллели и аккордов прогрессии.
 */
export function CircleOfFifthsSvg({
  selectedTonic,
  selectedMode,
  highlightedChords = [],
  previewChords = [],
  onSelectTonicAndMode,
}: CircleOfFifthsSvgProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const [hoveredTip, setHoveredTip] = useState<string | null>(null);

  const size = 256;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 104;
  const innerR = 66;

  const activeIndex =
    selectedMode === 'major'
      ? FIFTHS_MAJOR.indexOf(selectedTonic)
      : FIFTHS_MINOR.findIndex((m) => m.replace(/m$/, '') === selectedTonic);

  const subdominantIdx = activeIndex >= 0 ? (activeIndex + 11) % 12 : -1;
  const dominantIdx = activeIndex >= 0 ? (activeIndex + 1) % 12 : -1;

  // Ноты тонического трезвучия активной тональности для сравнения при наведении
  const tonicChordNotes = useMemo(() => {
    const tonicSymbol = selectedMode === 'minor' ? `${selectedTonic}m` : selectedTonic;
    return Chord.get(tonicSymbol).notes;
  }, [selectedTonic, selectedMode]);

  const progressionTargets = useMemo(() => {
    const majorChromas = new Set<number>();
    const minorChromas = new Set<number>();
    for (const sym of highlightedChords) {
      const target = resolveCircleTarget(sym);
      if (!target) continue;
      if (target.isMinor) {
        minorChromas.add(target.chroma);
      } else {
        majorChromas.add(target.chroma);
      }
    }
    return { majorChromas, minorChromas };
  }, [highlightedChords]);

  const previewTargets = useMemo(() => {
    const majorChromas = new Set<number>();
    const minorChromas = new Set<number>();
    for (const sym of previewChords) {
      const target = resolveCircleTarget(sym);
      if (!target) continue;
      if (target.isMinor) {
        minorChromas.add(target.chroma);
      } else {
        majorChromas.add(target.chroma);
      }
    }
    return { majorChromas, minorChromas };
  }, [previewChords]);

  /**
   * Возвращает список нот аккорда узла, совпадающих с тоническим трезвучием.
   */
  const formatSharedTonicNotes = (nodeChordSymbol: string): string => {
    const nodeNotes = Chord.get(nodeChordSymbol).notes;
    const tonicChromas = new Set(
      tonicChordNotes.map((n) => Note.chroma(n)).filter((ch): ch is number => ch !== undefined),
    );
    const shared: string[] = [];
    for (const n of nodeNotes) {
      const ch = Note.chroma(n);
      if (ch !== undefined && tonicChromas.has(ch) && !shared.includes(n)) {
        shared.push(n);
      }
    }
    const listText = shared.length > 0 ? shared.join(' ') : '—';
    return locale === 'ru'
      ? `Общие с тоникой ноты: ${listText}`
      : `Shared notes with tonic: ${listText}`;
  };

  /**
   * Собирает текст подсказки для мажорного или минорного узла круга.
   */
  const getSectorTooltip = (idx: number, isMajorRing: boolean): string => {
    const majName = FIFTHS_MAJOR.at(idx) ?? 'C';
    const minName = FIFTHS_MINOR.at(idx) ?? 'Am';
    const label = isMajorRing ? `${majName} major` : `${minName} (minor)`;
    const sharedLine = formatSharedTonicNotes(isMajorRing ? majName : minName);

    let mainLine: string;
    if (idx === activeIndex) {
      const isSameMode =
        (isMajorRing && selectedMode === 'major') || (!isMajorRing && selectedMode === 'minor');
      if (isSameMode) {
        mainLine =
          locale === 'ru'
            ? `${label} — активная тоника (I ступень). Центр устойчивости текущей тональности.`
            : `${label} — active tonic (I degree). Home center of the current key.`;
      } else {
        mainLine =
          locale === 'ru'
            ? `${label} — параллельная тональность. Состоит из тех же самых нот и знаков при ключе, но имеет другую главную ноту (тонику) и настроение.`
            : `${label} — relative key. Shares the exact same notes and key signature, but has a different home note (tonic) and mood.`;
      }
    } else if (idx === subdominantIdx) {
      mainLine =
        locale === 'ru'
          ? `${label} — субдоминантовая область (IV / iv ступень, шаг влево по кругу). Подходит для мягкого развития прогрессии и модуляции.`
          : `${label} — subdominant neighbor (IV / iv degree, 1 step counterclockwise). Ideal for smooth harmonic motion and modulation.`;
    } else if (idx === dominantIdx) {
      mainLine =
        locale === 'ru'
          ? `${label} — доминантовая область (V / v ступень, шаг вправо по кругу). Создаёт тяготение обратно в тонику.`
          : `${label} — dominant neighbor (V / v degree, 1 step clockwise). Creates strong pull back to the tonic.`;
    } else if (onSelectTonicAndMode) {
      mainLine =
        locale === 'ru'
          ? `Нажмите, чтобы выбрать тональность ${label}`
          : `Click to select ${label}`;
    } else {
      mainLine = label;
    }

    return `${mainLine}\n${sharedLine}`;
  };

  return (
    <div
      onMouseLeave={() => setHoveredTip(null)}
      className="relative flex flex-col items-center justify-center p-2"
    >
      {hoveredTip && (
        <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 w-max max-w-[290px] px-3 py-2 rounded-md border border-border-strong bg-bg-secondary text-fg-primary shadow-xl font-code text-xs leading-snug whitespace-pre-line">
          {hoveredTip}
        </div>
      )}

      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="select-none">
        <circle
          cx={cx}
          cy={cy}
          r={outerR + 14}
          fill="var(--bg-primary)"
          stroke="var(--border-subtle)"
          strokeWidth={1.2}
        />
        <circle
          cx={cx}
          cy={cy}
          r={innerR - 18}
          fill="var(--bg-secondary)"
          stroke="var(--border-subtle)"
          strokeWidth={1}
        />

        {FIFTHS_MAJOR.map((majName, idx) => {
          const minLabel = FIFTHS_MINOR.at(idx) ?? 'Am';
          const minTonic = minLabel.replace(/m$/, '');
          const angleDeg = idx * 30 - 90;
          const angleRad = (angleDeg * Math.PI) / 180;
          const xMaj = cx + outerR * Math.cos(angleRad);
          const yMaj = cy + outerR * Math.sin(angleRad);
          const xMin = cx + innerR * Math.cos(angleRad);
          const yMin = cy + innerR * Math.sin(angleRad);

          const isSectorActive = idx === activeIndex;
          const isMajorSelected = isSectorActive && selectedMode === 'major';
          const isMinorSelected = isSectorActive && selectedMode === 'minor';
          const isNeighbor = idx === subdominantIdx || idx === dominantIdx;

          const majChroma = Note.chroma(majName);
          const minChroma = Note.chroma(minTonic);
          const isMajInProgression =
            majChroma !== undefined && progressionTargets.majorChromas.has(majChroma);
          const isMinInProgression =
            minChroma !== undefined && progressionTargets.minorChromas.has(minChroma);
          const isMajPreview =
            majChroma !== undefined && previewTargets.majorChromas.has(majChroma);
          const isMinPreview =
            minChroma !== undefined && previewTargets.minorChromas.has(minChroma);

          return (
            <g key={majName}>
              {/* Внешний узел: мажорная тональность */}
              <g
                onMouseEnter={() => setHoveredTip(getSectorTooltip(idx, true))}
                onClick={() => onSelectTonicAndMode?.(majName, 'major')}
                className={onSelectTonicAndMode ? 'cursor-pointer' : 'cursor-default'}
              >
                {(isMajInProgression || isMajPreview) && (
                  <circle
                    cx={xMaj}
                    cy={yMaj}
                    r={18.5}
                    fill="none"
                    stroke={isMajPreview ? 'var(--accent-cyan)' : 'var(--accent-orange)'}
                    strokeWidth={isMajPreview ? 2.8 : 2.4}
                    strokeDasharray={isMajPreview ? '3 2' : undefined}
                  />
                )}
                <circle
                  cx={xMaj}
                  cy={yMaj}
                  r={15}
                  fill={
                    isMajorSelected
                      ? 'var(--accent-green)'
                      : isSectorActive
                        ? 'var(--accent-purple)'
                        : isNeighbor
                          ? 'var(--bg-tertiary)'
                          : 'var(--bg-secondary)'
                  }
                  stroke={
                    isMajorSelected
                      ? 'var(--accent-green)'
                      : isSectorActive
                        ? 'var(--accent-purple)'
                        : isNeighbor
                          ? 'var(--accent-cyan)'
                          : 'var(--border-subtle)'
                  }
                  strokeWidth={1.4}
                />
                <text
                  x={xMaj}
                  y={yMaj + 3.5}
                  textAnchor="middle"
                  className={`font-code text-[11px] font-bold ${
                    isMajorSelected || isSectorActive ? 'fill-bg-primary' : 'fill-fg-primary'
                  }`}
                >
                  {majName}
                </text>
              </g>

              {/* Внутренний узел: параллельный минор */}
              <g
                onMouseEnter={() => setHoveredTip(getSectorTooltip(idx, false))}
                onClick={() => onSelectTonicAndMode?.(minTonic, 'minor')}
                className={onSelectTonicAndMode ? 'cursor-pointer' : 'cursor-default'}
              >
                {(isMinInProgression || isMinPreview) && (
                  <circle
                    cx={xMin}
                    cy={yMin}
                    r={16.5}
                    fill="none"
                    stroke={isMinPreview ? 'var(--accent-cyan)' : 'var(--accent-orange)'}
                    strokeWidth={isMinPreview ? 2.8 : 2.4}
                    strokeDasharray={isMinPreview ? '3 2' : undefined}
                  />
                )}
                <circle
                  cx={xMin}
                  cy={yMin}
                  r={13}
                  fill={
                    isMinorSelected
                      ? 'var(--accent-green)'
                      : isSectorActive
                        ? 'var(--accent-purple)'
                        : isNeighbor
                          ? 'var(--bg-tertiary)'
                          : 'transparent'
                  }
                  stroke={
                    isMinorSelected
                      ? 'var(--accent-green)'
                      : isSectorActive
                        ? 'var(--accent-purple)'
                        : isNeighbor
                          ? 'var(--accent-cyan)'
                          : 'transparent'
                  }
                  strokeWidth={1.2}
                />
                <text
                  x={xMin}
                  y={yMin + 3}
                  textAnchor="middle"
                  className={`font-code text-[9.5px] ${
                    isMinorSelected || isSectorActive
                      ? 'fill-bg-primary font-bold'
                      : isNeighbor
                        ? 'fill-accent-cyan font-semibold'
                        : 'fill-fg-muted'
                  }`}
                >
                  {minLabel}
                </text>
              </g>
            </g>
          );
        })}

        <text
          x={cx}
          y={cy + 4}
          textAnchor="middle"
          className="fill-accent-cyan font-code text-xs font-bold"
        >
          5ths
        </text>
      </svg>
    </div>
  );
}
