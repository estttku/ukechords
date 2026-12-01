import { Note } from '@tonaljs/tonal';
import { ArrowRight, CheckCircle2, RotateCcw, Volume2, XCircle } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { PianoKeyboardSvg } from '../components/PianoKeyboardSvg';
import { createTranslator, type TranslationKey } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { midiToFrequency } from '../theory/fretboard-math';

interface EarQuestion {
  promptKey: TranslationKey;
  midiNotes: number[];
  options: string[];
  correctAnswer: string;
}

const ROUND_SIZE = 10;

const INTERVAL_CHORD_POOL: readonly EarQuestion[] = Array.of(
  {
    promptKey: 'trainer_q_major_triad',
    midiNotes: Array.of(60, 64, 67),
    options: Array.of('Major (C)', 'Minor (Cm)', 'Diminished (Cdim)', 'Augmented (Caug)'),
    correctAnswer: 'Major (C)',
  },
  {
    promptKey: 'trainer_q_minor_triad',
    midiNotes: Array.of(60, 63, 67),
    options: Array.of('Major (C)', 'Minor (Cm)', 'Suspended (Csus4)', 'Dominant 7 (C7)'),
    correctAnswer: 'Minor (Cm)',
  },
  {
    promptKey: 'trainer_q_dom7',
    midiNotes: Array.of(60, 64, 67, 70),
    options: Array.of('Cmaj7', 'C7 (Dominant)', 'Cm7', 'Cm7b5'),
    correctAnswer: 'C7 (Dominant)',
  },
  {
    promptKey: 'trainer_q_maj7',
    midiNotes: Array.of(60, 64, 67, 71),
    options: Array.of('Cmaj7', 'C7 (Dominant)', 'Cm7', 'Cdim7'),
    correctAnswer: 'Cmaj7',
  },
  {
    promptKey: 'trainer_q_m7',
    midiNotes: Array.of(60, 63, 67, 70),
    options: Array.of('Cmaj7', 'C7 (Dominant)', 'Cm7', 'Cm(maj7)'),
    correctAnswer: 'Cm7',
  },
  {
    promptKey: 'trainer_q_p5',
    midiNotes: Array.of(60, 67),
    options: Array.of('Major 3rd (3M)', 'Perfect 4th (4P)', 'Perfect 5th (5P)', 'Octave (8P)'),
    correctAnswer: 'Perfect 5th (5P)',
  },
  {
    promptKey: 'trainer_q_maj3',
    midiNotes: Array.of(60, 64),
    options: Array.of('Minor 3rd (3m)', 'Major 3rd (3M)', 'Perfect 5th (5P)', 'Major 6th (6M)'),
    correctAnswer: 'Major 3rd (3M)',
  },
  {
    promptKey: 'trainer_q_min3',
    midiNotes: Array.of(60, 63),
    options: Array.of('Minor 3rd (3m)', 'Major 3rd (3M)', 'Perfect 4th (4P)', 'Minor 6th (6m)'),
    correctAnswer: 'Minor 3rd (3m)',
  },
  {
    promptKey: 'trainer_q_p4',
    midiNotes: Array.of(60, 65),
    options: Array.of('Major 2nd (2M)', 'Major 3rd (3M)', 'Perfect 4th (4P)', 'Perfect 5th (5P)'),
    correctAnswer: 'Perfect 4th (4P)',
  },
  {
    promptKey: 'trainer_q_oct',
    midiNotes: Array.of(60, 72),
    options: Array.of('Perfect 5th (5P)', 'Major 6th (6M)', 'Minor 7th (7m)', 'Octave (8P)'),
    correctAnswer: 'Octave (8P)',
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

function randomDetuneCents(): number {
  const sign = Math.random() < 0.5 ? -1 : 1;
  return sign * (18 + Math.floor(Math.random() * 28));
}
export function TrainerView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  const [trainerMode, setTrainerMode] = useState<'piano' | 'intervals' | 'pitch'>('piano');
  const [whiteOnly, setWhiteOnly] = useState<boolean>(true);
  const [octaveCount, setOctaveCount] = useState<1 | 2 | 3>(1);
  const [pianoTargets, setPianoTargets] = useState<string[]>(() => generatePianoRound(true, 1));

  const [detuneOffset, setDetuneOffset] = useState<number>(() => randomDetuneCents());
  const [userSliderCents, setUserSliderCents] = useState<number>(0);

  const [qIndex, setQIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [roundFinished, setRoundFinished] = useState(false);

  const currentIntervalQ = useMemo(
    () => INTERVAL_CHORD_POOL.at(qIndex % INTERVAL_CHORD_POOL.length) ?? INTERVAL_CHORD_POOL.at(0),
    [qIndex],
  );

  const currentPianoTarget = pianoTargets.at(qIndex) ?? 'C4';

  const restartRound = (nextWhite = whiteOnly, nextOctaves = octaveCount): void => {
    setQIndex(0);
    setSelectedAnswer(null);
    setCorrectCount(0);
    setRoundFinished(false);
    setPianoTargets(generatePianoRound(nextWhite, nextOctaves));
    setDetuneOffset(randomDetuneCents());
    setUserSliderCents(0);
  };

  const playCurrentPrompt = async (): Promise<void> => {
    if (trainerMode === 'intervals' && currentIntervalQ) {
      for (let i = 0; i < currentIntervalQ.midiNotes.length; i += 1) {
        const midi = currentIntervalQ.midiNotes.at(i) ?? 60;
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
      trainerMode === 'intervals' ? (currentIntervalQ?.correctAnswer ?? '') : currentPianoTarget;
    if (answer === expected) {
      setCorrectCount((v) => v + 1);
    }
  };

  const handleCheckPitchMatch = (): void => {
    if (selectedAnswer !== null) return;
    const residual = Math.abs(detuneOffset + userSliderCents);
    const isMatch = residual <= 6;
    setSelectedAnswer(isMatch ? 'ok' : 'miss');
    if (isMatch) {
      setCorrectCount((v) => v + 1);
    }
  };

  const handleNext = (): void => {
    if (qIndex + 1 >= ROUND_SIZE) {
      setRoundFinished(true);
      return;
    }
    setSelectedAnswer(null);
    setDetuneOffset(randomDetuneCents());
    setUserSliderCents(0);
    setQIndex((v) => v + 1);
  };
  const startOctaveForKeyboard = octaveCount === 3 ? 3 : 4;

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
          </div>
        </div>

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

        {roundFinished ? (
          <div className="p-6 rounded border border-border-subtle bg-bg-primary text-center space-y-4">
            <div className="text-sm font-bold text-accent-cyan">{t('trainer_round_summary')}</div>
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
                    ? t(currentIntervalQ.promptKey)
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
                  {currentIntervalQ.options.map((opt) => {
                    const isChosen = selectedAnswer === opt;
                    const isRight = opt === currentIntervalQ.correctAnswer;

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
                        {selectedAnswer !== null && isRight && <CheckCircle2 className="w-4 h-4" />}
                        {selectedAnswer !== null && isChosen && !isRight && (
                          <XCircle className="w-4 h-4" />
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
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    value={userSliderCents}
                    disabled={selectedAnswer !== null}
                    onChange={(e) => setUserSliderCents(Number(e.target.value))}
                    className="w-full accent-accent-purple cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-fg-muted">
                      Offset: {userSliderCents > 0 ? `+${userSliderCents}` : userSliderCents} cents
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
                            : 'text-accent-red'
                        }
                      >
                        {selectedAnswer === 'ok'
                          ? 'OK (±6 cents)'
                          : `Δ ${detuneOffset + userSliderCents} cents`}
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
      </section>
    </div>
  );
}
