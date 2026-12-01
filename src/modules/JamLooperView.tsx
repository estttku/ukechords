import { Minus, Play, Plus, SlidersHorizontal, Square, Trash2, Volume2 } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { FINGERPICKING_PATTERNS } from '../audio/fingerpicking-patterns';
import {
  type JamBarItem,
  jamRhythmEngine,
  type SchedulerTickState,
  type StrumDirection,
} from '../audio/rhythm-scheduler';
import { REAL_STRUM_PATTERNS } from '../audio/strum-patterns';
import { screenWakeLock } from '../audio/wake-lock';
import { ChordDiagramSvg } from '../components/ChordDiagramSvg';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { generateChordVoicings } from '../theory/chord-generator';
import type { PickStep, StringIndex } from '../types/music';
import { getStandardTunings } from '../utils/preset-toml';

const PRESET_CHORD_OPTIONS = Array.of(
  'C',
  'Cm',
  'C7',
  'Cmaj7',
  'D',
  'Dm',
  'D7',
  'Dmaj7',
  'E',
  'Em',
  'E7',
  'Em7',
  'F',
  'Fm',
  'F7',
  'Fmaj7',
  'G',
  'Gm',
  'G7',
  'Gmaj7',
  'A',
  'Am',
  'A7',
  'Am7',
  'Bb',
  'Bm',
  'B7',
  'Bm7b5',
);

export function JamLooperView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const bpm = useAppStore((s) => s.bpm);
  const setBpm = useAppStore((s) => s.setBpm);
  const lastAnalysis = useAppStore((s) => s.lastAnalysis);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const customStrums = useAppStore((s) => s.customStrums);
  const addCustomStrum = useAppStore((s) => s.addCustomStrum);
  const removeCustomStrum = useAppStore((s) => s.removeCustomStrum);
  const customPicks = useAppStore((s) => s.customPicks);
  const addCustomPick = useAppStore((s) => s.addCustomPick);
  const removeCustomPick = useAppStore((s) => s.removeCustomPick);

  const activeStrings = useMemo(
    () => (tuningId === 'custom' ? customStrings : getStandardTunings()[tuningId]),
    [tuningId, customStrings],
  );

  const { t } = createTranslator(locale);

  const [bars, setBars] = useState<JamBarItem[]>(() => {
    if (lastAnalysis && lastAnalysis.chords.length > 0) {
      return lastAnalysis.chords.map((c, idx) => ({
        id: `bar-${idx}-${c.normalizedSymbol}`,
        symbol: c.normalizedSymbol,
        roman: c.romanNumeral,
        voicing: c.selectedVoicing,
      }));
    }
    return Array.of('C', 'G', 'Am', 'F').map((sym, idx) => ({
      id: `init-${idx}-${sym}`,
      symbol: sym,
      roman: Array.of('I', 'V', 'vi', 'IV').at(idx) ?? 'I',
      voicing: generateChordVoicings(sym, activeStrings, 8).at(0) ?? null,
    }));
  });

  const [playMode, setPlayMode] = useState<'strum' | 'pick'>('strum');
  const [patternId, setPatternId] = useState<string>('island');
  const [pickPatternId, setPickPatternId] = useState<string>('pick-forward');
  const [showBuilder, setShowBuilder] = useState(false);
  const [builderName, setBuilderName] = useState('');
  const [customSteps, setCustomSteps] = useState<StrumDirection[]>(
    Array.of('down', 'rest', 'down', 'up', 'chuck', 'up', 'down', 'up'),
  );
  const [customPickSteps, setCustomPickSteps] = useState<PickStep[]>(
    Array.of(0, 1, 2, 3, 2, 1, 2, 3),
  );
  const [metronomeEnabled, setMetronomeEnabled] = useState(true);
  const [speedTrainer, setSpeedTrainer] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [tick, setTick] = useState<SchedulerTickState>({
    barIndex: 0,
    subBeatIndex: 0,
    isLookAheadNextBar: false,
  });
  const [newChordInput, setNewChordInput] = useState('G7');
  const completedLoopsRef = useRef(0);
  useEffect(() => {
    return () => {
      jamRhythmEngine.stop();
      void screenWakeLock.release();
    };
  }, []);

  const resolvedCustomStrumSteps = useMemo(() => {
    if (patternId === 'custom') return customSteps;
    const saved = customStrums.find((s) => s.id === patternId);
    return saved ? saved.steps : undefined;
  }, [patternId, customSteps, customStrums]);

  const resolvedCustomPickSeq = useMemo(() => {
    const saved = customPicks.find((p) => p.id === pickPatternId);
    return saved ? saved.stringSequence : undefined;
  }, [pickPatternId, customPicks]);

  useEffect(() => {
    const activePat = playMode === 'strum' ? patternId : pickPatternId;
    jamRhythmEngine.queuePatternUpdate({
      playMode,
      patternId: activePat,
      customSteps: resolvedCustomStrumSteps,
      customPickSeq: resolvedCustomPickSeq,
    });
  }, [playMode, patternId, pickPatternId, resolvedCustomStrumSteps, resolvedCustomPickSeq]);

  const handleToggleMetronome = (): void => {
    const nextState = !metronomeEnabled;
    setMetronomeEnabled(nextState);
    jamRhythmEngine.setMetronomeEnabled(nextState);
  };

  const togglePlayback = async (): Promise<void> => {
    if (isPlaying) {
      jamRhythmEngine.stop();
      void screenWakeLock.release();
      setIsPlaying(false);
      return;
    }

    completedLoopsRef.current = 0;
    setIsPlaying(true);
    void screenWakeLock.request();
    const activePat = playMode === 'strum' ? patternId : pickPatternId;

    await jamRhythmEngine.start({
      bars,
      bpm,
      playMode,
      patternId: activePat,
      customSteps: resolvedCustomStrumSteps,
      customPickSeq: resolvedCustomPickSeq,
      tuningStrings: activeStrings,
      metronomeEnabled,
      onTick: (state) => {
        setTick(state);
        if (speedTrainer && state.barIndex === 0 && state.subBeatIndex === 0) {
          completedLoopsRef.current += 1;
          if (completedLoopsRef.current > 1 && completedLoopsRef.current % 2 === 1) {
            setBpm(useAppStore.getState().bpm + 5);
          }
        }
      },
    });
  };

  const handleAddBar = (chordName?: string): void => {
    const clean = (chordName ?? newChordInput).trim();
    if (!clean || bars.length >= 16) return;
    const voicing = generateChordVoicings(clean, activeStrings, 8).at(0) ?? null;
    setBars((prev) =>
      Array.of(...prev, { id: crypto.randomUUID(), symbol: clean, roman: '•', voicing }),
    );
  };

  const handleRemoveBar = (id: string): void => {
    if (bars.length <= 1) return;
    setBars((prev) => prev.filter((b) => b.id !== id));
  };

  const PINCH_COMBOS: readonly (readonly StringIndex[])[] = Array.of(
    Array.of<StringIndex>(0, 3),
    Array.of<StringIndex>(1, 3),
    Array.of<StringIndex>(2, 3),
    Array.of<StringIndex>(0, 2),
    Array.of<StringIndex>(1, 2),
    Array.of<StringIndex>(1, 2, 3),
    Array.of<StringIndex>(0, 1, 2, 3),
  );

  const PICK_STEP_CYCLE: readonly PickStep[] = Array.of<PickStep>(
    0,
    1,
    2,
    3,
    ...PINCH_COMBOS,
    'down',
    'up',
    'chuck',
    'thump',
    'fan',
    'rasgueado',
    'roll',
    'mute',
    'rest',
  );

  const isSamePickStep = (a: PickStep, b: PickStep): boolean => {
    if (typeof a === 'object' && typeof b === 'object') {
      return a.length === b.length && a.every((val, i) => val === b[i]);
    }
    return a === b;
  };

  const cycleCustomStep = (idx: number): void => {
    const order: StrumDirection[] = Array.of(
      'down',
      'up',
      'chuck',
      'thump',
      'fan',
      'rasgueado',
      'roll',
      'mute',
      'rest',
    );
    setCustomSteps((prev) => {
      const copy = Array.from(prev);
      const current = copy[idx] ?? 'rest';
      copy[idx] = order[(order.indexOf(current) + 1) % order.length] ?? 'down';
      return copy;
    });
  };

  const cycleCustomPickStep = (idx: number): void => {
    setCustomPickSteps((prev) => {
      const copy = Array.from(prev);
      const current = copy[idx] ?? 0;
      const currentPos = PICK_STEP_CYCLE.findIndex((item) => isSamePickStep(item, current));
      copy[idx] = PICK_STEP_CYCLE[(currentPos + 1) % PICK_STEP_CYCLE.length] ?? 0;
      return copy;
    });
  };

  const formatPickStepShort = (step: PickStep): string => {
    if (step === 'down') return 'D';
    if (step === 'up') return 'U';
    if (step === 'chuck') return 'X';
    if (step === 'thump') return '●';
    if (step === 'fan') return '≋';
    if (step === 'rasgueado') return '⇶';
    if (step === 'roll') return '⤸';
    if (step === 'mute') return '✕';
    if (step === 'rest') return '-';
    if (typeof step === 'object') {
      return `[${step.map((s) => 4 - s).join('+')}]`;
    }
    return String(4 - step);
  };

  const getStepTooltip = (step: PickStep): string => {
    if (step === 'down') return t('step_tip_down');
    if (step === 'up') return t('step_tip_up');
    if (step === 'chuck') return t('step_tip_chuck');
    if (step === 'thump') return t('step_tip_thump');
    if (step === 'fan') return t('step_tip_fan');
    if (step === 'rasgueado') return t('step_tip_rasgueado');
    if (step === 'roll') return t('step_tip_roll');
    if (step === 'mute') return t('step_tip_mute');
    if (step === 'rest') return t('step_tip_rest');
    if (typeof step === 'object') {
      const labels = step.map(
        (s) => `#${4 - s} (${(activeStrings[s] ?? 'C4').replace(/\d+/, '')})`,
      );
      return `${t('step_tip_pinch')}: ${labels.join(' + ')}`;
    }
    const note = (activeStrings[step] ?? 'C4').replace(/\d+/, '');
    return `${t('step_tip_string')} #${4 - step} (${note})`;
  };

  const formatStrumStepSymbol = (dir: StrumDirection): string => {
    if (dir === 'down') return '↓';
    if (dir === 'up') return '↑';
    if (dir === 'chuck') return '×';
    if (dir === 'thump') return '●';
    if (dir === 'fan') return '≋';
    if (dir === 'rasgueado') return '⇶';
    if (dir === 'roll') return '⤸';
    if (dir === 'mute') return '✕';
    return '—';
  };

  const handleSaveCustomPattern = (): void => {
    if (playMode === 'strum') {
      const defaultName = `My Strum (${customSteps.map(formatStrumStepSymbol).join(' ')})`;
      const finalName = builderName.trim() || defaultName;
      const newId = `user-strum-${crypto.randomUUID()}`;
      addCustomStrum({ id: newId, name: finalName, steps: Array.from(customSteps) });
      setPatternId(newId);
    } else {
      const defaultName = `My Pick (${customPickSteps.map(formatPickStepShort).join(' - ')})`;
      const finalName = builderName.trim() || defaultName;
      const newId = `user-pick-${crypto.randomUUID()}`;
      addCustomPick({
        id: newId,
        name: finalName,
        stringSequence: Array.from(customPickSteps),
      });
      setPickPatternId(newId);
    }
    setBuilderName('');
  };

  const nextBarIndex = bars.length > 0 ? (tick.barIndex + 1) % bars.length : 0;
  return (
    <div className="space-y-5">
      <section className="p-4 rounded border border-border-subtle bg-bg-secondary space-y-3">
        {/* Секция 1: Транспорт, темп BPM, метроном и автоускорение справа */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border-subtle/70">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void togglePlayback()}
              title={isPlaying ? t('jam_stop') : t('jam_play')}
              className={`w-28 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded font-code text-xs font-bold cursor-pointer ${
                isPlaying
                  ? 'bg-accent-red text-bg-primary'
                  : 'bg-accent-green text-bg-primary hover:opacity-90'
              }`}
            >
              {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? t('jam_stop') : t('jam_play')}</span>
            </button>

            <div className="inline-flex items-center gap-1.5 bg-bg-primary border border-border-subtle rounded px-2.5 py-1.5 font-code text-xs">
              <span className="text-fg-muted">{t('jam_bpm')}:</span>
              <button
                type="button"
                onClick={() => setBpm(bpm - 5)}
                title="-5 BPM"
                className="p-0.5 text-fg-secondary hover:text-accent-cyan cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="number"
                min={40}
                max={240}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-10 text-center bg-transparent text-accent-cyan font-bold outline-none"
              />
              <button
                type="button"
                onClick={() => setBpm(bpm + 5)}
                title="+5 BPM"
                className="p-0.5 text-fg-secondary hover:text-accent-cyan cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleMetronome}
              title={t('jam_metronome')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border font-code text-xs cursor-pointer ${
                metronomeEnabled
                  ? 'border-accent-orange bg-accent-orange/15 text-accent-orange font-semibold'
                  : 'border-border-subtle bg-bg-primary text-fg-muted hover:text-fg-primary'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t('jam_metronome')}</span>
            </button>
          </div>

          <label
            data-tip={t('jam_speed_trainer_hint')}
            className="inline-flex items-center gap-1.5 font-code text-xs text-fg-secondary cursor-help"
          >
            <input
              type="checkbox"
              checked={speedTrainer}
              onChange={(e) => setSpeedTrainer(e.target.checked)}
              className="accent-accent-green cursor-pointer"
            />
            <span>{t('jam_speed_trainer')}</span>
          </label>
        </div>

        {/* Секция 2: Режим игры (Бой / Перебор), выбор паттерна и добавление тактов */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5 font-code text-xs">
              <button
                type="button"
                onClick={() => setPlayMode('strum')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  playMode === 'strum'
                    ? 'bg-accent-purple text-bg-primary font-bold'
                    : 'text-fg-muted'
                }`}
              >
                {t('jam_mode_strum')}
              </button>
              <button
                type="button"
                onClick={() => setPlayMode('pick')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  playMode === 'pick'
                    ? 'bg-accent-purple text-bg-primary font-bold'
                    : 'text-fg-muted'
                }`}
              >
                {t('jam_mode_pick')}
              </button>
            </div>

            <div className="flex items-center gap-1.5 bg-bg-primary border border-border-subtle rounded px-2.5 py-1.5 font-code text-xs">
              <span className="text-fg-muted">
                {playMode === 'strum' ? t('jam_pattern') : t('jam_mode_pick')}:
              </span>
              {playMode === 'strum' ? (
                <select
                  value={patternId}
                  onChange={(e) => setPatternId(e.target.value)}
                  className="bg-bg-primary text-accent-purple font-bold outline-none cursor-pointer max-w-[240px]"
                >
                  {customStrums.map((pat) => (
                    <option
                      key={pat.id}
                      value={pat.id}
                      className="bg-bg-secondary text-accent-green"
                    >
                      ★ {pat.name}
                    </option>
                  ))}
                  {REAL_STRUM_PATTERNS.map((pat) => (
                    <option key={pat.id} value={pat.id} className="bg-bg-secondary text-fg-primary">
                      {pat.name}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={pickPatternId}
                  onChange={(e) => setPickPatternId(e.target.value)}
                  className="bg-bg-primary text-accent-cyan font-bold outline-none cursor-pointer max-w-[240px]"
                >
                  {customPicks.map((pat) => (
                    <option
                      key={pat.id}
                      value={pat.id}
                      className="bg-bg-secondary text-accent-green"
                    >
                      ★ {pat.name}
                    </option>
                  ))}
                  {FINGERPICKING_PATTERNS.map((pat) => (
                    <option key={pat.id} value={pat.id} className="bg-bg-secondary text-fg-primary">
                      {pat.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowBuilder(!showBuilder)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-accent-cyan hover:border-accent-cyan cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t('jam_custom_builder_btn')}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              aria-label={t('jam_select_chord')}
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  setNewChordInput(e.target.value);
                  handleAddBar(e.target.value);
                }
                e.currentTarget.blur();
              }}
              className="px-2 py-1.5 rounded border border-border-subtle bg-bg-primary font-code text-xs text-fg-secondary outline-none focus-visible:border-accent-cyan cursor-pointer"
            >
              <option value="" className="bg-bg-secondary text-fg-muted">
                {t('jam_select_chord')}
              </option>
              {PRESET_CHORD_OPTIONS.map((ch) => (
                <option key={ch} value={ch} className="bg-bg-secondary text-fg-primary">
                  {ch}
                </option>
              ))}
            </select>

            <span className="font-code text-xs text-fg-muted">{t('jam_or_enter_chord')}</span>

            <input
              type="text"
              value={newChordInput}
              onChange={(e) => setNewChordInput(e.target.value)}
              placeholder="Am7"
              className="w-16 px-2 py-1.5 rounded border border-border-subtle bg-bg-primary font-code text-xs text-fg-primary outline-none focus:border-accent-cyan"
            />
            <button
              type="button"
              onClick={() => handleAddBar()}
              disabled={!newChordInput.trim() || bars.length >= 16}
              title={t('jam_add_chord')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-cyan cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('jam_add_chord')}</span>
            </button>
          </div>
        </div>

        {showBuilder && (
          <div className="pt-3 border-t border-border-subtle space-y-3 font-code text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-fg-secondary font-semibold">
                {playMode === 'strum'
                  ? t('jam_builder_strum_title')
                  : t('jam_builder_pick_combo_title')}
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={builderName}
                  onChange={(e) => setBuilderName(e.target.value)}
                  placeholder={t('jam_builder_name_placeholder')}
                  className="px-2.5 py-1 rounded border border-border-subtle bg-bg-primary text-xs text-fg-primary outline-none focus:border-accent-cyan"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomPattern}
                  className="px-3 py-1 rounded bg-accent-green text-bg-primary font-bold hover:opacity-90 cursor-pointer"
                >
                  {t('jam_builder_save')}
                </button>
              </div>
            </div>

            {playMode === 'strum' ? (
              <div className="flex flex-wrap items-center gap-2">
                {customSteps.map((dir, idx) => (
                  <button
                    key={`b-step-${idx}`}
                    type="button"
                    data-tip={getStepTooltip(dir)}
                    onClick={() => {
                      cycleCustomStep(idx);
                      setPatternId('custom');
                    }}
                    className={`w-9 h-9 rounded border border-border-strong bg-bg-primary font-bold hover:border-accent-purple cursor-pointer ${
                      dir === 'thump'
                        ? 'text-accent-pink'
                        : dir === 'fan' || dir === 'rasgueado' || dir === 'roll'
                          ? 'text-accent-purple'
                          : dir === 'mute'
                            ? 'text-accent-yellow'
                            : 'text-accent-orange'
                    }`}
                  >
                    {formatStrumStepSymbol(dir)}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {customPickSteps.map((step, idx) => {
                  const isStrumAction = typeof step === 'string';
                  const isPinch = typeof step === 'object';
                  const label = isStrumAction
                    ? formatStrumStepSymbol(step)
                    : typeof step === 'object'
                      ? step.map((s) => 4 - s).join('+')
                      : `#${4 - step} (${(activeStrings[step] ?? 'C').replace(/\d+/, '')})`;

                  return (
                    <button
                      key={`p-step-${idx}`}
                      type="button"
                      data-tip={getStepTooltip(step)}
                      onClick={() => cycleCustomPickStep(idx)}
                      className={`min-w-[46px] px-2 h-9 rounded border border-border-strong bg-bg-primary font-bold hover:border-accent-cyan cursor-pointer ${
                        step === 'thump'
                          ? 'text-accent-pink'
                          : step === 'fan' || step === 'rasgueado' || step === 'roll'
                            ? 'text-accent-purple'
                            : step === 'mute'
                              ? 'text-accent-yellow'
                              : isStrumAction
                                ? 'text-accent-orange'
                                : isPinch
                                  ? 'text-accent-green'
                                  : 'text-accent-cyan'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {(customStrums.length > 0 || customPicks.length > 0) && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {customStrums.map((s) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-accent-orange/40 bg-bg-primary text-[11px] text-accent-orange"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPlayMode('strum');
                        setCustomSteps(Array.from(s.steps));
                        setPatternId(s.id);
                        setBuilderName(s.name);
                      }}
                      title={
                        locale === 'ru' ? 'Загрузить бой в редактор' : 'Load strum into editor'
                      }
                      className="hover:underline cursor-pointer font-semibold"
                    >
                      {s.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCustomStrum(s.id)}
                      className="text-fg-muted hover:text-accent-red cursor-pointer ml-1"
                    >
                      ×
                    </button>
                  </span>
                ))}
                {customPicks.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-accent-cyan/40 bg-bg-primary text-[11px] text-accent-cyan"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPlayMode('pick');
                        setCustomPickSteps(Array.from(p.stringSequence));
                        setPickPatternId(p.id);
                        setBuilderName(p.name);
                      }}
                      title={
                        locale === 'ru' ? 'Загрузить перебор в редактор' : 'Load pick into editor'
                      }
                      className="hover:underline cursor-pointer font-semibold"
                    >
                      {p.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCustomPick(p.id)}
                      className="text-fg-muted hover:text-accent-red cursor-pointer ml-1"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {bars.map((bar, idx) => {
          const isCurrent = isPlaying && tick.barIndex === idx;
          const isNextLookAhead =
            isPlaying && tick.isLookAheadNextBar && nextBarIndex === idx && !isCurrent;

          return (
            <div
              key={bar.id}
              className={`p-2.5 rounded border flex flex-col items-center gap-2 ${
                isCurrent
                  ? 'border-accent-green bg-accent-green/10'
                  : isNextLookAhead
                    ? 'border-accent-yellow bg-accent-yellow/10'
                    : 'border-border-subtle bg-bg-secondary'
              }`}
            >
              <div className="w-full flex items-center justify-between font-code text-[11px]">
                <span className="text-fg-muted">
                  #{idx + 1} ({bar.roman})
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveBar(bar.id)}
                  title="Удалить такт"
                  className="text-fg-muted hover:text-accent-red cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              {bar.voicing ? (
                <ChordDiagramSvg
                  symbol={bar.symbol}
                  voicing={bar.voicing}
                  tuningStrings={activeStrings}
                  leftHanded={leftHanded}
                  compact
                  showLike
                />
              ) : (
                <div className="py-6 font-code text-xs text-accent-cyan font-bold">
                  {bar.symbol}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
