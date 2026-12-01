import type { ReactNode } from 'react';

interface CircleOfFifthsSvgProps {
  selectedTonic: string;
  onSelectTonic: (tonic: string) => void;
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
 * Отрисовывает интерактивный векторный Квинтовый круг для выбора тональности и просмотра родственных связей.
 */
export function CircleOfFifthsSvg({
  selectedTonic,
  onSelectTonic,
}: CircleOfFifthsSvgProps): ReactNode {
  const size = 250;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 104;
  const innerR = 68;

  const activeIndex = FIFTHS_MAJOR.indexOf(selectedTonic);

  return (
    <div className="flex flex-col items-center justify-center p-2">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="select-none">
        <circle
          cx={cx}
          cy={cy}
          r={outerR + 12}
          fill="var(--bg-primary)"
          stroke="var(--border-subtle)"
          strokeWidth={1.2}
        />
        <circle
          cx={cx}
          cy={cy}
          r={innerR - 16}
          fill="var(--bg-secondary)"
          stroke="var(--border-subtle)"
          strokeWidth={1}
        />

        {FIFTHS_MAJOR.map((majName, idx) => {
          const angleDeg = idx * 30 - 90;
          const angleRad = (angleDeg * Math.PI) / 180;
          const xMaj = cx + outerR * Math.cos(angleRad);
          const yMaj = cy + outerR * Math.sin(angleRad);
          const xMin = cx + innerR * Math.cos(angleRad);
          const yMin = cy + innerR * Math.sin(angleRad);

          const isSelected = idx === activeIndex;
          const isNeighbor =
            activeIndex >= 0 && ((idx + 1) % 12 === activeIndex || (activeIndex + 1) % 12 === idx);

          return (
            <g
              key={majName}
              onClick={() => onSelectTonic(majName)}
              className="cursor-pointer group"
            >
              <circle
                cx={xMaj}
                cy={yMaj}
                r={15}
                fill={
                  isSelected
                    ? 'var(--accent-purple)'
                    : isNeighbor
                      ? 'var(--bg-tertiary)'
                      : 'var(--bg-secondary)'
                }
                stroke={
                  isSelected
                    ? 'var(--accent-purple)'
                    : isNeighbor
                      ? 'var(--accent-cyan)'
                      : 'var(--border-subtle)'
                }
                strokeWidth={1.3}
              />
              <text
                x={xMaj}
                y={yMaj + 3.5}
                textAnchor="middle"
                className={`font-code text-[11px] font-bold ${
                  isSelected ? 'fill-bg-primary' : 'fill-fg-primary'
                }`}
              >
                {majName}
              </text>

              <text
                x={xMin}
                y={yMin + 3}
                textAnchor="middle"
                className={`font-code text-[9px] ${
                  isSelected ? 'fill-accent-green font-bold' : 'fill-fg-muted'
                }`}
              >
                {FIFTHS_MINOR.at(idx) ?? ''}
              </text>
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
