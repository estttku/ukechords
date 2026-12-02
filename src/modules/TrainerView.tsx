import { Note } from '@tonaljs/tonal';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Volume2,
  XCircle,
} from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { PianoKeyboardSvg } from '../components/PianoKeyboardSvg';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { midiToFrequency } from '../theory/fretboard-math';
import type { TrainerStatPoint } from '../types/music';

interface LocalizedEarQuestion {
  difficulty: 1 | 2 | 3;
  promptRu: string;
  promptEn: string;
  midiNotes: number[];
  optionsRu: string[];
  optionsEn: string[];
  correctIndex: number;
}

const ROUND_SIZE = 10;

const INTERVAL_CHORD_POOL: readonly LocalizedEarQuestion[] = Array.of(
  // Уровень 1: 2 ноты (базовые интервалы)
  {
    difficulty: 1,
    promptRu: 'Определите интервал между двумя нотами:',
    promptEn: 'Identify the interval between the two notes:',
    midiNotes: Array.of(60, 63),
    optionsRu: Array.of(
      'Малая терция (3m)',
      'Большая терция (3M)',
      'Чистая кварта (4P)',
      'Чистая квинта (5P)',
    ),
    optionsEn: Array.of('Minor 3rd (3m)', 'Major 3rd (3M)', 'Perfect 4th (4P)', 'Perfect 5th (5P)'),
    correctIndex: 0,
  },
  {
    difficulty: 1,
    promptRu: 'Определите интервал между двумя нотами:',
    promptEn: 'Identify the interval between the two notes:',
    midiNotes: Array.of(60, 64),
    optionsRu: Array.of(
      'Малая терция (3m)',
      'Большая терция (3M)',
      'Чистая квинта (5P)',
      'Октава (8P)',
    ),
    optionsEn: Array.of('Minor 3rd (3m)', 'Major 3rd (3M)', 'Perfect 5th (5P)', 'Octave (8P)'),
    correctIndex: 1,
  },
  {
    difficulty: 1,
    promptRu: 'Определите интервал между двумя нотами:',
    promptEn: 'Identify the interval between the two notes:',
    midiNotes: Array.of(60, 65),
    optionsRu: Array.of(
      'Большая секунда (2M)',
      'Большая терция (3M)',
      'Чистая кварта (4P)',
      'Чистая квинта (5P)',
    ),
    optionsEn: Array.of('Major 2nd (2M)', 'Major 3rd (3M)', 'Perfect 4th (4P)', 'Perfect 5th (5P)'),
    correctIndex: 2,
  },
  {
    difficulty: 1,
    promptRu: 'Определите интервал между двумя нотами:',
    promptEn: 'Identify the interval between the two notes:',
    midiNotes: Array.of(60, 67),
    optionsRu: Array.of(
      'Большая терция (3M)',
      'Чистая кварта (4P)',
      'Чистая квинта (5P)',
      'Октава (8P)',
    ),
    optionsEn: Array.of('Major 3rd (3M)', 'Perfect 4th (4P)', 'Perfect 5th (5P)', 'Octave (8P)'),
    correctIndex: 2,
  },
  {
    difficulty: 1,
    promptRu: 'Определите интервал между двумя нотами:',
    promptEn: 'Identify the interval between the two notes:',
    midiNotes: Array.of(60, 72),
    optionsRu: Array.of(
      'Чистая квинта (5P)',
      'Большая секста (6M)',
      'Малая септима (7m)',
      'Чистая октава (8P)',
    ),
    optionsEn: Array.of(
      'Perfect 5th (5P)',
      'Major 6th (6M)',
      'Minor 7th (7m)',
      'Perfect Octave (8P)',
    ),
    correctIndex: 3,
  },

  // Уровень 2: 3 ноты (трезвучия) и базовые септаккорды
  {
    difficulty: 2,
    promptRu: 'Определите тип трезвучия из трёх нот:',
    promptEn: 'Identify the triad quality (3 notes):',
    midiNotes: Array.of(60, 64, 67),
    optionsRu: Array.of(
      'Мажорное (C)',
      'Минорное (Cm)',
      'Уменьшённое (Cdim)',
      'Увеличенное (Caug)',
    ),
    optionsEn: Array.of('Major (C)', 'Minor (Cm)', 'Diminished (Cdim)', 'Augmented (Caug)'),
    correctIndex: 0,
  },
  {
    difficulty: 2,
    promptRu: 'Определите тип трезвучия из трёх нот:',
    promptEn: 'Identify the triad quality (3 notes):',
    midiNotes: Array.of(60, 63, 67),
    optionsRu: Array.of(
      'Мажорное (C)',
      'Минорное (Cm)',
      'Задержанное (Csus4)',
      'Увеличенное (Caug)',
    ),
    optionsEn: Array.of('Major (C)', 'Minor (Cm)', 'Suspended (Csus4)', 'Augmented (Caug)'),
    correctIndex: 1,
  },
  {
    difficulty: 2,
    promptRu: 'Определите тип трезвучия из трёх нот:',
    promptEn: 'Identify the triad quality (3 notes):',
    midiNotes: Array.of(60, 63, 66),
    optionsRu: Array.of(
      'Минорное (Cm)',
      'Уменьшённое (Cdim)',
      'Увеличенное (Caug)',
      'Задержанное (Csus2)',
    ),
    optionsEn: Array.of('Minor (Cm)', 'Diminished (Cdim)', 'Augmented (Caug)', 'Suspended (Csus2)'),
    correctIndex: 1,
  },
  {
    difficulty: 2,
    promptRu: 'Определите тип септаккорда на слух:',
    promptEn: 'Identify the seventh chord type by ear:',
    midiNotes: Array.of(60, 64, 67, 70),
    optionsRu: Array.of(
      'Большой мажорный (Cmaj7)',
      'Доминантсептаккорд (C7)',
      'Малый минорный (Cm7)',
      'Полууменьшённый (Cm7b5)',
    ),
    optionsEn: Array.of(
      'Major 7th (Cmaj7)',
      'Dominant 7th (C7)',
      'Minor 7th (Cm7)',
      'Half-diminished (Cm7b5)',
    ),
    correctIndex: 1,
  },
  {
    difficulty: 2,
    promptRu: 'Определите тип септаккорда на слух:',
    promptEn: 'Identify the seventh chord type by ear:',
    midiNotes: Array.of(60, 64, 67, 71),
    optionsRu: Array.of(
      'Большой мажорный (Cmaj7)',
      'Доминантсептаккорд (C7)',
      'Малый минорный (Cm7)',
      'Уменьшённый (Cdim7)',
    ),
    optionsEn: Array.of(
      'Major 7th (Cmaj7)',
      'Dominant 7th (C7)',
      'Minor 7th (Cm7)',
      'Diminished 7th (Cdim7)',
    ),
    correctIndex: 0,
  },

  // Уровень 3: сложные интервалы, тритоны, нонаккорды и альтерации
  {
    difficulty: 3,
    promptRu: 'Определите напряжённый интервал:',
    promptEn: 'Identify the tense interval:',
    midiNotes: Array.of(60, 66),
    optionsRu: Array.of(
      'Чистая кварта (4P)',
      'Тритон (4A / 5d)',
      'Чистая квинта (5P)',
      'Малая секста (6m)',
    ),
    optionsEn: Array.of(
      'Perfect 4th (4P)',
      'Tritone (4A / 5d)',
      'Perfect 5th (5P)',
      'Minor 6th (6m)',
    ),
    correctIndex: 1,
  },
  {
    difficulty: 3,
    promptRu: 'Определите широкий или составной интервал:',
    promptEn: 'Identify the wide or compound interval:',
    midiNotes: Array.of(60, 74),
    optionsRu: Array.of(
      'Малая септима (7m)',
      'Большая септима (7M)',
      'Чистая октава (8P)',
      'Большая нона (9M)',
    ),
    optionsEn: Array.of(
      'Minor 7th (7m)',
      'Major 7th (7M)',
      'Perfect Octave (8P)',
      'Major 9th (9M)',
    ),
    correctIndex: 3,
  },
  {
    difficulty: 3,
    promptRu: 'Определите сложный джазовый септаккорд:',
    promptEn: 'Identify the complex jazz seventh chord:',
    midiNotes: Array.of(60, 63, 66, 70),
    optionsRu: Array.of(
      'Малый минорный (Cm7)',
      'Полууменьшённый (Cm7b5)',
      'Уменьшённый (Cdim7)',
      'Минорный большой (Cm(maj7))',
    ),
    optionsEn: Array.of(
      'Minor 7th (Cm7)',
      'Half-diminished (Cm7b5)',
      'Diminished 7th (Cdim7)',
      'Minor-major 7th (Cm(maj7))',
    ),
    correctIndex: 1,
  },
  {
    difficulty: 3,
    promptRu: 'Определите сложный джазовый септаккорд:',
    promptEn: 'Identify the complex jazz seventh chord:',
    midiNotes: Array.of(60, 63, 66, 69),
    optionsRu: Array.of(
      'Полууменьшённый (Cm7b5)',
      'Уменьшённый септаккорд (Cdim7)',
      'Доминантсептаккорд (C7)',
      'Малый минорный (Cm7)',
    ),
    optionsEn: Array.of(
      'Half-diminished (Cm7b5)',
      'Diminished 7th (Cdim7)',
      'Dominant 7th (C7)',
      'Minor 7th (Cm7)',
    ),
    correctIndex: 1,
  },
  {
    difficulty: 3,
    promptRu: 'Определите окраску нонаккорда:',
    promptEn: 'Identify the ninth chord color:',
    midiNotes: Array.of(60, 64, 67, 71, 74),
    optionsRu: Array.of(
      'Доминантовый нонаккорд (C9)',
      'Большой мажорный нонаккорд (Cmaj9)',
      'Минорный нонаккорд (Cm9)',
      'Добавленная 9-я (Cadd9)',
    ),
    optionsEn: Array.of(
      'Dominant 9th (C9)',
      'Major 9th (Cmaj9)',
      'Minor 9th (Cm9)',
      'Added 9th (Cadd9)',
    ),
    correctIndex: 1,
  },
);

const WHITE_OFFSETS = Array.of(0, 2, 4, 5, 7, 9, 11);

function generatePianoRound(whiteOnly: boolean, octaveCount: 1 | 2 | 3): string[] {
  const startOctave = octaveCount === 3 ? 3 : 4;
  const pool: number[] = [];

  for (let oct = 0; oct < octaveCount; oct += 1) {
    const baseMidi = (startOctave + oct + 1) * 12;
    for (let semitone = 0; semitone < 12; semitone += 1) {
      if (whiteOnly && !WHITE_OFFSETS.includes(semitone)) continue;
      pool.push(baseMidi + semitone);
    }
  }

  const notes: string[] = [];
  for (let i = 0; i < ROUND_SIZE; i += 1) {
    const midi = pool[Math.floor(Math.random() * pool.length)] ?? 60;
    notes.push(Note.fromMidiSharps(midi));
  }
  return notes;
}

function randomDetuneCents(level: 1 | 2 | 3): number {
  const sign = Math.random() < 0.5 ? -1 : 1;
  const minOffset = level === 1 ? 22 : level === 2 ? 15 : 9;
  const spread = level === 1 ? 26 : level === 2 ? 25 : 22;
  return sign * (minOffset + Math.floor(Math.random() * spread));
}
/**
 * Отрисовывает красивый векторный график прогресса с цветовой индикацией уровня сложности каждой точки.
 */
function ModeProgressChart({
  title,
  points,
  levelPrefix,
  locale,
}: {
  title: string;
  points: TrainerStatPoint[];
  levelPrefix: string;
  locale: 'ru' | 'en';
}): ReactNode {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (points.length === 0) return null;

  const width = 560;
  const height = 185;
  const padLeft = 36;
  const padRight = 28;
  const padTop = 38;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (points.length - 1)) * plotW;
    const y = padTop + ((100 - pt.accuracyPercent) / 100) * plotH;
    return { x, y, pt, idx };
  });

  const polylineStr = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  const getLevelColor = (lvl: number): string => {
    if (lvl >= 3) return 'var(--accent-orange)';
    if (lvl === 2) return 'var(--accent-cyan)';
    return 'var(--accent-green)';
  };

  const selectedCoord = activeIdx !== null ? coords.at(activeIdx) : undefined;

  return (
    <div
      onClick={() => setActiveIdx(null)}
      className="p-3.5 rounded border border-border-subtle bg-bg-primary space-y-2"
    >
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-accent-purple">{title}</span>
        <span className="text-fg-muted">
          {points.length}{' '}
          {locale === 'ru'
            ? points.length === 1
              ? 'раунд'
              : 'раунд.'
            : points.length === 1
              ? 'round'
              : 'rounds'}
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
        >
          {[0, 50, 100].map((val) => {
            const y = padTop + ((100 - val) / 100) * plotH;
            return (
              <g key={`grid-${val}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--border-subtle)"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-fg-muted font-code text-[9px]"
                >
                  {val}%
                </text>
              </g>
            );
          })}

          {coords.length > 1 && (
            <polyline
              fill="none"
              stroke="var(--accent-purple)"
              strokeWidth={2}
              points={polylineStr}
            />
          )}

          {coords.map(({ x, y, pt, idx }) => {
            const dotColor = getLevelColor(pt.difficultyLevel);
            const isSelected = activeIdx === idx;
            return (
              <g
                key={pt.id}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIdx(isSelected ? null : idx);
                }}
                className="cursor-pointer"
              >
                {/* Увеличенная невидимая область клика/тапа для мобильных устройств */}
                <circle cx={x} cy={y} r={16} fill="transparent" />
                <circle
                  cx={x}
                  cy={y}
                  r={isSelected ? 7.5 : 5.5}
                  fill={dotColor}
                  stroke={isSelected ? 'var(--fg-primary)' : 'var(--bg-primary)'}
                  strokeWidth={2}
                />
                <text
                  x={x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-fg-muted font-code text-[9px]"
                >
                  #{idx + 1}
                </text>
              </g>
            );
          })}

          {/* Всплывающая подсказка выбранной точки графика */}
          {selectedCoord &&
            (() => {
              const boxW = 136;
              const boxH = 26;
              const clampedX = Math.max(
                padLeft,
                Math.min(width - padRight - boxW, selectedCoord.x - boxW / 2),
              );
              const boxY = Math.max(4, selectedCoord.y - boxH - 11);
              const badgeColor = getLevelColor(selectedCoord.pt.difficultyLevel);

              return (
                <g className="pointer-events-none">
                  <rect
                    x={clampedX}
                    y={boxY}
                    width={boxW}
                    height={boxH}
                    rx={5}
                    fill="var(--bg-secondary)"
                    stroke={badgeColor}
                    strokeWidth={1.3}
                  />
                  <text
                    x={clampedX + boxW / 2}
                    y={boxY + 16.5}
                    textAnchor="middle"
                    fill={badgeColor}
                    className="font-code text-[10px] font-bold"
                  >
                    #{selectedCoord.idx + 1}: {selectedCoord.pt.accuracyPercent}% ({levelPrefix}{' '}
                    {selectedCoord.pt.difficultyLevel})
                  </text>
                </g>
              );
            })()}
        </svg>
      </div>
    </div>
  );
}

export function TrainerView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const trainerStats = useAppStore((s) => s.trainerStats);
  const addTrainerStat = useAppStore((s) => s.addTrainerStat);
  const clearTrainerStats = useAppStore((s) => s.clearTrainerStats);
  const { t } = createTranslator(locale);

  const [trainerMode, setTrainerMode] = useState<'piano' | 'intervals' | 'pitch' | 'stats'>(
    'piano',
  );
  const [whiteOnly, setWhiteOnly] = useState<boolean>(true);
  const [octaveCount, setOctaveCount] = useState<1 | 2 | 3>(1);
  const [intervalDifficulty, setIntervalDifficulty] = useState<1 | 2 | 3>(1);
  const [intervalDirection, setIntervalDirection] = useState<'asc' | 'desc' | 'all'>('asc');
  const [pitchDifficulty, setPitchDifficulty] = useState<1 | 2 | 3>(1);

  const [pianoTargets, setPianoTargets] = useState<string[]>(() => generatePianoRound(true, 1));
  const [detuneOffset, setDetuneOffset] = useState<number>(() => randomDetuneCents(1));
  const [userSliderCents, setUserSliderCents] = useState<number>(0);

  const [qIndex, setQIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [roundFinished, setRoundFinished] = useState(false);

  const filteredPool = useMemo(
    () => INTERVAL_CHORD_POOL.filter((q) => q.difficulty === intervalDifficulty),
    [intervalDifficulty],
  );

  const currentIntervalQ = useMemo(
    () => filteredPool.at(qIndex % Math.max(1, filteredPool.length)) ?? filteredPool.at(0),
    [filteredPool, qIndex],
  );

  const currentPianoTarget = pianoTargets.at(qIndex) ?? 'C4';

  const restartRound = (
    nextWhite = whiteOnly,
    nextOctaves = octaveCount,
    nextPitchLvl = pitchDifficulty,
  ): void => {
    setQIndex(0);
    setSelectedAnswer(null);
    setCorrectCount(0);
    setRoundFinished(false);
    setPianoTargets(generatePianoRound(nextWhite, nextOctaves));
    setDetuneOffset(randomDetuneCents(nextPitchLvl));
    setUserSliderCents(0);
  };

  const isCurrentIntervalDescending = useMemo(() => {
    if (intervalDifficulty !== 1) return false;
    if (intervalDirection === 'desc') return true;
    if (intervalDirection === 'asc') return false;
    return qIndex % 2 === 1;
  }, [intervalDifficulty, intervalDirection, qIndex]);

  const playCurrentPrompt = async (): Promise<void> => {
    if (trainerMode === 'intervals' && currentIntervalQ) {
      const notesOrder = isCurrentIntervalDescending
        ? [...currentIntervalQ.midiNotes].reverse()
        : currentIntervalQ.midiNotes;
      for (let i = 0; i < notesOrder.length; i += 1) {
        const midi = notesOrder.at(i) ?? 60;
        await ukuleleSynth.playFrequency(midiToFrequency(midi), i * 0.25, 0.32);
      }
      return;
    }
    if (trainerMode === 'pitch') {
      await ukuleleSynth.playFrequency(440, 0, 0.32);
      const totalCents = detuneOffset + userSliderCents;
      const adjustedFreq = 440 * 2 ** (totalCents / 1200);
      await ukuleleSynth.playFrequency(adjustedFreq, 0.55, 0.32);
      return;
    }
    const midi = Note.midi(currentPianoTarget) ?? 60;
    await ukuleleSynth.playFrequency(midiToFrequency(midi), 0, 0.35);
  };

  const handleAnswer = (answer: string): void => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(answer);
    const expected =
      trainerMode === 'intervals' && currentIntervalQ
        ? ((locale === 'ru' ? currentIntervalQ.optionsRu : currentIntervalQ.optionsEn).at(
            currentIntervalQ.correctIndex,
          ) ?? '')
        : currentPianoTarget;
    if (answer === expected) {
      setCorrectCount((v) => v + 1);
    }
  };

  const handleCheckPitchMatch = (): void => {
    if (selectedAnswer !== null) return;
    const tolerance = pitchDifficulty === 1 ? 20 : pitchDifficulty === 2 ? 10 : 5;
    const residual = Math.abs(detuneOffset + userSliderCents);
    const isMatch = residual <= tolerance;
    setSelectedAnswer(isMatch ? 'ok' : 'miss');
    if (isMatch) {
      setCorrectCount((v) => v + 1);
    }
  };

  const handleNext = (): void => {
    if (qIndex + 1 >= ROUND_SIZE) {
      setRoundFinished(true);
      if (trainerMode === 'piano' || trainerMode === 'intervals' || trainerMode === 'pitch') {
        const pianoLevel = whiteOnly ? (octaveCount === 1 ? 1 : 2) : octaveCount >= 2 ? 3 : 2;
        const level =
          trainerMode === 'piano'
            ? pianoLevel
            : trainerMode === 'intervals'
              ? intervalDifficulty
              : pitchDifficulty;
        addTrainerStat({
          id: crypto.randomUUID(),
          mode: trainerMode,
          accuracyPercent: Math.round((correctCount / ROUND_SIZE) * 100),
          difficultyLevel: level,
          difficultyLabel: `${t('trainer_stats_level_badge')}${level}`,
        });
      }
      return;
    }
    setSelectedAnswer(null);
    setDetuneOffset(randomDetuneCents(pitchDifficulty));
    setUserSliderCents(0);
    setQIndex((v) => v + 1);
  };

  const startOctaveForKeyboard = octaveCount === 3 ? 3 : 4;
  // Точная позиция правильного ответа на шкале [-50..+50]
  const exactTargetSliderCents = Math.max(-50, Math.min(50, -detuneOffset));
  const targetMarkerPercent = ((exactTargetSliderCents + 50) / 100) * 100;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <section className="p-5 rounded border border-border-subtle bg-bg-secondary space-y-5 font-code">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-accent-purple">{t('trainer_title')}</h2>

          <div className="inline-flex flex-wrap rounded border border-border-subtle bg-bg-primary p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setTrainerMode('piano');
                restartRound();
              }}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                trainerMode === 'piano'
                  ? 'bg-accent-purple text-bg-primary font-bold'
                  : 'text-fg-muted'
              }`}
            >
              {t('trainer_mode_piano_ear')}
            </button>
            <button
              type="button"
              onClick={() => {
                setTrainerMode('intervals');
                restartRound();
              }}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                trainerMode === 'intervals'
                  ? 'bg-accent-purple text-bg-primary font-bold'
                  : 'text-fg-muted'
              }`}
            >
              {t('trainer_mode_triads_intervals')}
            </button>
            <button
              type="button"
              onClick={() => {
                setTrainerMode('pitch');
                restartRound();
              }}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                trainerMode === 'pitch'
                  ? 'bg-accent-purple text-bg-primary font-bold'
                  : 'text-fg-muted'
              }`}
            >
              {t('trainer_mode_pitch_match')}
            </button>
            <button
              type="button"
              onClick={() => setTrainerMode('stats')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded cursor-pointer ${
                trainerMode === 'stats'
                  ? 'bg-accent-cyan text-bg-primary font-bold'
                  : 'text-fg-muted hover:text-accent-cyan'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{t('trainer_tab_stats')}</span>
            </button>
          </div>
        </div>

        {trainerMode === 'stats' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-3 text-fg-secondary">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-accent-green inline-block" />
                  <span>{t('trainer_stats_level_badge')} 1</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-accent-cyan inline-block" />
                  <span>{t('trainer_stats_level_badge')} 2</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-accent-orange inline-block" />
                  <span>{t('trainer_stats_level_badge')} 3</span>
                </span>
              </div>

              {trainerStats.length > 0 && (
                <button
                  type="button"
                  onClick={clearTrainerStats}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary text-fg-muted hover:text-accent-red cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('trainer_stats_clear')}</span>
                </button>
              )}
            </div>

            {trainerStats.length === 0 ? (
              <p className="p-6 rounded border border-border-subtle bg-bg-primary text-center text-xs text-fg-muted">
                {t('trainer_stats_empty')}
              </p>
            ) : (
              <div className="space-y-4">
                <ModeProgressChart
                  title={t('trainer_mode_piano_ear')}
                  points={trainerStats.filter((s) => s.mode === 'piano')}
                  levelPrefix={t('trainer_stats_level_badge')}
                  locale={locale}
                />
                <ModeProgressChart
                  title={t('trainer_mode_triads_intervals')}
                  points={trainerStats.filter((s) => s.mode === 'intervals')}
                  levelPrefix={t('trainer_stats_level_badge')}
                  locale={locale}
                />
                <ModeProgressChart
                  title={t('trainer_mode_pitch_match')}
                  points={trainerStats.filter((s) => s.mode === 'pitch')}
                  levelPrefix={t('trainer_stats_level_badge')}
                  locale={locale}
                />
              </div>
            )}
          </div>
        ) : (
          <>
            {trainerMode === 'piano' && !roundFinished && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setWhiteOnly(true);
                      restartRound(true, octaveCount);
                    }}
                    className={`px-2.5 py-1 rounded border cursor-pointer ${
                      whiteOnly
                        ? 'border-accent-cyan bg-accent-cyan/15 text-accent-cyan font-bold'
                        : 'border-border-subtle bg-bg-primary text-fg-secondary'
                    }`}
                  >
                    {t('trainer_piano_white_only')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWhiteOnly(false);
                      restartRound(false, octaveCount);
                    }}
                    className={`px-2.5 py-1 rounded border cursor-pointer ${
                      !whiteOnly
                        ? 'border-accent-cyan bg-accent-cyan/15 text-accent-cyan font-bold'
                        : 'border-border-subtle bg-bg-primary text-fg-secondary'
                    }`}
                  >
                    {t('trainer_piano_all_keys')}
                  </button>
                </div>

                <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5">
                  {Array.of(1 as const, 2 as const, 3 as const).map((oct) => (
                    <button
                      key={`oct-${oct}`}
                      type="button"
                      onClick={() => {
                        setOctaveCount(oct);
                        restartRound(whiteOnly, oct);
                      }}
                      className={`px-2.5 py-1 rounded cursor-pointer ${
                        octaveCount === oct
                          ? 'bg-accent-orange text-bg-primary font-bold'
                          : 'text-fg-muted'
                      }`}
                    >
                      {oct === 1
                        ? t('trainer_octave_1')
                        : oct === 2
                          ? t('trainer_octave_2')
                          : t('trainer_octave_3')}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {trainerMode === 'intervals' && !roundFinished && (
              <div className="space-y-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-fg-muted">{t('trainer_difficulty')}:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.of(
                      { lvl: 1 as const, label: t('trainer_diff_1') },
                      { lvl: 2 as const, label: t('trainer_diff_2') },
                      { lvl: 3 as const, label: t('trainer_diff_3') },
                    ).map((item) => (
                      <button
                        key={`diff-${item.lvl}`}
                        type="button"
                        onClick={() => {
                          setIntervalDifficulty(item.lvl);
                          restartRound();
                        }}
                        className={`px-2.5 py-1 rounded border cursor-pointer ${
                          intervalDifficulty === item.lvl
                            ? 'border-accent-orange bg-accent-orange/15 text-accent-orange font-bold'
                            : 'border-border-subtle bg-bg-primary text-fg-secondary hover:border-accent-orange'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {intervalDifficulty === 1 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-fg-muted">{t('trainer_dir_label')}:</span>
                    <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5">
                      {Array.of(
                        { id: 'asc' as const, label: t('trainer_dir_asc') },
                        { id: 'desc' as const, label: t('trainer_dir_desc') },
                        { id: 'all' as const, label: t('trainer_dir_all') },
                      ).map((dirOpt) => (
                        <button
                          key={`dir-${dirOpt.id}`}
                          type="button"
                          onClick={() => {
                            setIntervalDirection(dirOpt.id);
                            restartRound();
                          }}
                          className={`px-2.5 py-1 rounded cursor-pointer ${
                            intervalDirection === dirOpt.id
                              ? 'bg-accent-cyan text-bg-primary font-bold'
                              : 'text-fg-muted'
                          }`}
                        >
                          {dirOpt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {trainerMode === 'pitch' && !roundFinished && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-fg-muted">{t('trainer_difficulty')}:</span>
                <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5">
                  {Array.of(1 as const, 2 as const, 3 as const).map((lvl) => (
                    <button
                      key={`p-diff-${lvl}`}
                      type="button"
                      onClick={() => {
                        setPitchDifficulty(lvl);
                        restartRound(whiteOnly, octaveCount, lvl);
                      }}
                      className={`px-2.5 py-1 rounded cursor-pointer ${
                        pitchDifficulty === lvl
                          ? 'bg-accent-orange text-bg-primary font-bold'
                          : 'text-fg-muted'
                      }`}
                    >
                      {t('trainer_stats_level_badge')} {lvl} (±
                      {lvl === 1 ? '20' : lvl === 2 ? '10' : '5'}{' '}
                      {locale === 'ru' ? 'цент.' : 'cents'})
                    </button>
                  ))}
                </div>
              </div>
            )}
            {roundFinished ? (
              <div className="p-6 rounded border border-border-subtle bg-bg-primary text-center space-y-4">
                <div className="text-sm font-bold text-accent-cyan">
                  {t('trainer_round_summary')}
                </div>
                <div className="text-3xl font-bold text-accent-green">
                  {correctCount} / {ROUND_SIZE} ({Math.round((correctCount / ROUND_SIZE) * 100)}%)
                </div>
                <button
                  type="button"
                  onClick={() => restartRound()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-accent-purple text-bg-primary text-xs font-bold hover:opacity-90 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('trainer_restart')}</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs text-fg-muted">
                  <span>
                    #{qIndex + 1} / {ROUND_SIZE}
                  </span>
                  <span className="text-accent-green">
                    {t('trainer_score')}: {correctCount}/{qIndex + (selectedAnswer ? 1 : 0)}
                  </span>
                </div>

                <div className="p-4 rounded border border-border-subtle bg-bg-primary space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-fg-primary">
                      {trainerMode === 'intervals' && currentIntervalQ
                        ? locale === 'ru'
                          ? currentIntervalQ.promptRu
                          : currentIntervalQ.promptEn
                        : trainerMode === 'pitch'
                          ? t('trainer_pitch_hint')
                          : t('trainer_q_piano')}
                    </p>
                    <button
                      type="button"
                      onClick={() => void playCurrentPrompt()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-accent-cyan text-bg-primary text-xs font-bold hover:opacity-90 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{t('trainer_replay')}</span>
                    </button>
                  </div>

                  {trainerMode === 'intervals' && currentIntervalQ && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(locale === 'ru'
                        ? currentIntervalQ.optionsRu
                        : currentIntervalQ.optionsEn
                      ).map((opt, optIdx) => {
                        const isChosen = selectedAnswer === opt;
                        const isRight = optIdx === currentIntervalQ.correctIndex;

                        let btnStyle =
                          'border-border-subtle bg-bg-secondary text-fg-primary hover:border-accent-purple';
                        if (selectedAnswer !== null) {
                          if (isRight) {
                            btnStyle =
                              'border-accent-green bg-accent-green/15 text-accent-green font-bold';
                          } else if (isChosen) {
                            btnStyle = 'border-accent-red bg-accent-red/15 text-accent-red';
                          }
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleAnswer(opt)}
                            className={`p-3 rounded border text-xs text-left flex items-center justify-between cursor-pointer ${btnStyle}`}
                          >
                            <span>{opt}</span>
                            {selectedAnswer !== null && isRight && (
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                            )}
                            {selectedAnswer !== null && isChosen && !isRight && (
                              <XCircle className="w-4 h-4 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {trainerMode === 'piano' && (
                    <PianoKeyboardSvg
                      startOctave={startOctaveForKeyboard}
                      octaveCount={octaveCount}
                      whiteOnly={whiteOnly}
                      playOnClick
                      selectedNote={selectedAnswer}
                      correctNote={selectedAnswer !== null ? currentPianoTarget : null}
                      onKeyClick={(noteName) => handleAnswer(noteName)}
                    />
                  )}

                  {trainerMode === 'pitch' && (
                    <div className="space-y-3">
                      <div className="relative pt-4">
                        {selectedAnswer !== null && (
                          <div
                            style={{ left: `${targetMarkerPercent}%` }}
                            title={t('trainer_pitch_target_mark')}
                            className="absolute top-0 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                          >
                            <span className="px-1.5 py-0.5 rounded bg-accent-green text-bg-primary text-[10px] font-bold whitespace-nowrap">
                              {exactTargetSliderCents > 0
                                ? `+${exactTargetSliderCents}`
                                : exactTargetSliderCents}{' '}
                              {locale === 'ru' ? 'ц.' : 'c'}
                            </span>
                            <span className="w-0.5 h-3 bg-accent-green" />
                          </div>
                        )}
                        <input
                          type="range"
                          min={-50}
                          max={50}
                          value={userSliderCents}
                          disabled={selectedAnswer !== null}
                          onChange={(e) => setUserSliderCents(Number(e.target.value))}
                          className="w-full accent-accent-purple cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-fg-muted">
                          {t('trainer_pitch_offset_label')}:{' '}
                          {userSliderCents > 0 ? `+${userSliderCents}` : userSliderCents}{' '}
                          {locale === 'ru' ? 'центов' : 'cents'}
                        </span>
                        {selectedAnswer === null ? (
                          <button
                            type="button"
                            onClick={handleCheckPitchMatch}
                            className="px-3 py-1.5 rounded bg-accent-green text-bg-primary font-bold cursor-pointer"
                          >
                            {t('trainer_pitch_check')}
                          </button>
                        ) : (
                          <span
                            className={
                              selectedAnswer === 'ok'
                                ? 'text-accent-green font-bold'
                                : 'text-accent-red font-bold'
                            }
                          >
                            {(() => {
                              const errVal = detuneOffset + userSliderCents;
                              const signedErr = errVal > 0 ? `+${errVal}` : `${errVal}`;
                              const unit = locale === 'ru' ? 'ц.' : 'cents';
                              if (selectedAnswer === 'ok') {
                                return locale === 'ru'
                                  ? `Точно в унисон! (ошибка: ${signedErr} ${unit})`
                                  : `Exact unison! (error: ${signedErr} ${unit})`;
                              }
                              return locale === 'ru'
                                ? `Ошибка: ${signedErr} ${unit}`
                                : `Error: ${signedErr} ${unit}`;
                            })()}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={selectedAnswer === null}
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-accent-purple text-bg-primary text-xs font-bold hover:opacity-90 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>{t('trainer_next_question')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
