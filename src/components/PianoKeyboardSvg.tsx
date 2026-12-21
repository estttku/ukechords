import { Note } from '@tonaljs/tonal';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { midiToFrequency } from '../theory/fretboard-math';

interface PianoKeyboardSvgProps {
  startOctave?: number;
  octaveCount?: 1 | 2 | 3;
  targetNotes?: readonly string[];
  activeNote?: string | null;
  liveExactMidi?: number | null;
  selectedNote?: string | null;
  correctNote?: string | null;
  whiteOnly?: boolean;
  playOnClick?: boolean;
  onKeyClick?: (noteName: string) => void;
}

const WHITE_OFFSETS = Array.of(0, 2, 4, 5, 7, 9, 11);
const BLACK_ITEMS = Array.of(
  { offset: 1, afterWhiteIdx: 0 },
  { offset: 3, afterWhiteIdx: 1 },
  { offset: 6, afterWhiteIdx: 3 },
  { offset: 8, afterWhiteIdx: 4 },
  { offset: 10, afterWhiteIdx: 5 },
);

/**
 * Отрисовывает интерактивную SVG-клавиатуру фортепьяно в стиле IDE.
 */
export function PianoKeyboardSvg({
  startOctave = 4,
  octaveCount = 2,
  targetNotes = [],
  activeNote = null,
  liveExactMidi = null,
  selectedNote = null,
  correctNote = null,
  whiteOnly = false,
  playOnClick = true,
  onKeyClick,
}: PianoKeyboardSvgProps): ReactNode {
  const whiteKeyW = octaveCount === 3 ? 28 : 36;
  const whiteKeyH = 116;
  const blackKeyW = octaveCount === 3 ? 18 : 22;
  const blackKeyH = 70;

  const totalWhiteKeys = 7 * octaveCount;
  const width = totalWhiteKeys * whiteKeyW + 2;

  // Переводит дробный MIDI-номер в точную X-координату центра соответствующей клавиши
  const getExactPitchX = (exactMidi: number): number | null => {
    const minMidi = (startOctave + 1) * 12;
    const maxMidi = minMidi + octaveCount * 12 - 1;
    if (exactMidi < minMidi - 0.5 || exactMidi > maxMidi + 0.5) {
      return null;
    }

    const getNoteCenterX = (midiInt: number): number => {
      const rel = midiInt - minMidi;
      const octIdx = Math.floor(rel / 12);
      const semi = ((rel % 12) + 12) % 12;
      const whiteIdx = WHITE_OFFSETS.indexOf(semi);
      if (whiteIdx >= 0) {
        return 1 + (octIdx * 7 + whiteIdx + 0.5) * whiteKeyW;
      }
      const blackItem = BLACK_ITEMS.find((b) => b.offset === semi);
      const afterWhite = blackItem ? blackItem.afterWhiteIdx : 0;
      return 1 + (octIdx * 7 + afterWhite + 1) * whiteKeyW;
    };

    const lowerMidi = Math.floor(exactMidi);
    const upperMidi = lowerMidi + 1;
    const frac = exactMidi - lowerMidi;
    const x0 = getNoteCenterX(lowerMidi);
    const x1 = getNoteCenterX(upperMidi);
    return x0 + (x1 - x0) * frac;
  };

  const livePitchX = liveExactMidi !== null ? getExactPitchX(liveExactMidi) : null;
  const isLiveCentered =
    liveExactMidi !== null && Math.abs(liveExactMidi - Math.round(liveExactMidi)) <= 0.06;
  const [clickedMidi, setClickedMidi] = useState<number | null>(null);
  const clickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (clickTimerRef.current !== null) {
        window.clearTimeout(clickTimerRef.current);
      }
    };
  }, []);

  const handlePress = (noteName: string, midi: number): void => {
    setClickedMidi(midi);
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
    }
    clickTimerRef.current = window.setTimeout(() => {
      setClickedMidi(null);
    }, 140);

    if (playOnClick) {
      void ukuleleSynth.playFrequency(midiToFrequency(midi), 0, 0.32);
    }
    onKeyClick?.(noteName);
  };

  return (
    <div className="w-full overflow-x-auto flex justify-center py-2">
      <svg
        width={width}
        height={whiteKeyH + 4}
        viewBox={`0 0 ${width} ${whiteKeyH + 4}`}
        className="select-none"
      >
        {/* Белые клавиши */}
        {Array.from({ length: octaveCount }, (_, octIdx) => {
          const octave = startOctave + octIdx;
          return WHITE_OFFSETS.map((semitone, wIdx) => {
            const globalWhiteIdx = octIdx * 7 + wIdx;
            const x = 1 + globalWhiteIdx * whiteKeyW;
            const midi = (octave + 1) * 12 + semitone;
            const noteName = Note.fromMidiSharps(midi);

            const isClicked = clickedMidi !== null && midi === clickedMidi;
            const isTarget = targetNotes.includes(noteName);
            const isActive = activeNote === noteName;
            const isCorrect = correctNote === noteName;
            const isWrongSelected = selectedNote === noteName && correctNote !== noteName;

            let fill = '#ffffff';
            if (isCorrect) fill = '#86efac';
            else if (isWrongSelected) fill = '#fca5a5';
            else if (isClicked || isActive) fill = '#fdba74';
            else if (isTarget) fill = '#7dd3fc';

            return (
              <g
                key={noteName}
                onPointerDown={() => handlePress(noteName, midi)}
                className="cursor-pointer"
              >
                <rect
                  x={x}
                  y={1}
                  width={whiteKeyW}
                  height={whiteKeyH}
                  rx={2.5}
                  fill={fill}
                  stroke="#64748b"
                  strokeWidth={1}
                />
                <text
                  x={x + whiteKeyW / 2}
                  y={whiteKeyH - 10}
                  textAnchor="middle"
                  className="font-code text-[10px] font-bold fill-[#1f2328]"
                >
                  {noteName}
                </text>
              </g>
            );
          });
        })}

        {/* Чёрные клавиши (в режиме whiteOnly отображаются приглушённым неактивным цветом) */}
        {Array.from({ length: octaveCount }, (_, octIdx) => {
          const octave = startOctave + octIdx;
          return BLACK_ITEMS.map((item) => {
            const globalWhiteIdx = octIdx * 7 + item.afterWhiteIdx;
            const x = 1 + (globalWhiteIdx + 1) * whiteKeyW - blackKeyW / 2;
            const midi = (octave + 1) * 12 + item.offset;
            const noteName = Note.fromMidiSharps(midi);

            const isClicked = clickedMidi !== null && midi === clickedMidi;
            const isTarget = targetNotes.includes(noteName);
            const isActive = activeNote === noteName;
            const isCorrect = correctNote === noteName;
            const isWrongSelected = selectedNote === noteName && correctNote !== noteName;

            const isBlackHighlighted =
              !whiteOnly && (isCorrect || isWrongSelected || isClicked || isActive || isTarget);
            let fill = whiteOnly ? '#94a3b8' : '#1e293b';
            if (!whiteOnly) {
              if (isCorrect) fill = '#4ade80';
              else if (isWrongSelected) fill = '#f87171';
              else if (isClicked || isActive) fill = '#fb923c';
              else if (isTarget) fill = '#c4b5fd';
            }

            return (
              <g
                key={noteName}
                onPointerDown={() => {
                  if (!whiteOnly) handlePress(noteName, midi);
                }}
                className={whiteOnly ? 'cursor-not-allowed' : 'cursor-pointer'}
              >
                <rect
                  x={x}
                  y={1}
                  width={blackKeyW}
                  height={blackKeyH}
                  rx={2}
                  fill={fill}
                  stroke={whiteOnly ? '#64748b' : '#0f172a'}
                  strokeWidth={1}
                />
                {!whiteOnly && (
                  <text
                    x={x + blackKeyW / 2}
                    y={blackKeyH - 8}
                    textAnchor="middle"
                    className={`font-code text-[8px] font-bold ${
                      isBlackHighlighted ? 'fill-[#1f2328]' : 'fill-[#f8f8f2]'
                    }`}
                  >
                    {noteName.replace(/\d+/, '')}
                  </text>
                )}
              </g>
            );
          });
        })}

        {/* Мечущийся индикатор реального положения частоты с микрофона */}
        {livePitchX !== null && (
          <g className="pointer-events-none">
            <line
              x1={livePitchX}
              y1={4}
              x2={livePitchX}
              y2={whiteKeyH - 22}
              stroke={isLiveCentered ? '#2da44e' : '#fb8f44'}
              strokeWidth={1.5}
              strokeDasharray="2 2"
            />
            <circle
              cx={livePitchX}
              cy={whiteKeyH - 30}
              r={6}
              fill={isLiveCentered ? 'var(--accent-green)' : 'var(--accent-orange)'}
              stroke="#ffffff"
              strokeWidth={1.8}
            />
          </g>
        )}
      </svg>
    </div>
  );
}
