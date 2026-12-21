import { ChevronDown, Minus, Play, Plus, SlidersHorizontal, Square, Trash2, X } from 'lucide-react';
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
import { MetronomeControl } from '../components/MetronomeControl';
import { type DropdownOptionItem, SearchableDropdown } from '../components/SearchableDropdown';
import { getRhythmPatternTooltip } from '../data/rhythm-descriptions';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { generateChordVoicings } from '../theory/chord-generator';
import type { PickStep, StringIndex } from '../types/music';
import { resolveTuningStrings } from '../utils/preset-toml';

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
  const customTunings = useAppStore((s) => s.customTunings);
  const customStrums = useAppStore((s) => s.customStrums);
  const addCustomStrum = useAppStore((s) => s.addCustomStrum);
  const removeCustomStrum = useAppStore((s) => s.removeCustomStrum);
  const customPicks = useAppStore((s) => s.customPicks);
  const addCustomPick = useAppStore((s) => s.addCustomPick);
  const removeCustomPick = useAppStore((s) => s.removeCustomPick);
  const metronomeSound = useAppStore((s) => s.jamMetronomeSound);
  const setMetronomeSound = useAppStore((s) => s.setJamMetronomeSound);
  const metronomeVisual = useAppStore((s) => s.jamMetronomeVisual);
  const setMetronomeVisual = useAppStore((s) => s.setJamMetronomeVisual);
  const playMode = useAppStore((s) => s.jamPlayMode);
  const patternId = useAppStore((s) => s.jamPatternId);
  const pickPatternId = useAppStore((s) => s.jamPickPatternId);
  const setJamRhythmSelection = useAppStore((s) => s.setJamRhythmSelection);

  const activeStrings = useMemo(
    () => resolveTuningStrings(tuningId, customStrings, customTunings),
    [tuningId, customStrings, customTunings],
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

  const setPlayMode = (nextMode: 'strum' | 'pick'): void => {
    setJamRhythmSelection({ playMode: nextMode });
  };
  const setPatternId = (nextId: string): void => {
    setJamRhythmSelection({ patternId: nextId });
  };
  const setPickPatternId = (nextId: string): void => {
    setJamRhythmSelection({ pickPatternId: nextId });
  };
  const [showBuilder, setShowBuilder] = useState(false);
  const [builderName, setBuilderName] = useState('');
  const [customSteps, setCustomSteps] = useState<StrumDirection[]>(
    Array.of('down', 'rest', 'down', 'up', 'chuck', 'up', 'down', 'up'),
  );
  const [customPickSteps, setCustomPickSteps] = useState<PickStep[]>(
    Array.of(0, 1, 2, 3, 2, 1, 2, 3),
  );
  const [speedTrainer, setSpeedTrainer] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [tick, setTick] = useState<SchedulerTickState>({
    barIndex: 0,
    subBeatIndex: 0,
    isLookAheadNextBar: false,
  });
  const [newChordInput, setNewChordInput] = useState('G7');
  const [openStepMenuIdx, setOpenStepMenuIdx] = useState<number | null>(null);
  const completedLoopsRef = useRef(0);

  useEffect(() => {
    if (openStepMenuIdx === null) return;
    const closeMenu = (): void => setOpenStepMenuIdx(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, [openStepMenuIdx]);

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

  const handleToggleMetronomeSound = (): void => {
    const nextState = !metronomeSound;
    setMetronomeSound(nextState);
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
      metronomeEnabled: metronomeSound,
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

  const encodePickStepValue = (step: PickStep): string => {
    if (typeof step === 'string') return `act:${step}`;
    if (typeof step === 'object') return `pinch:${step.join(',')}`;
    return `str:${step}`;
  };

  const updateCustomStrumAt = (idx: number, nextDir: StrumDirection): void => {
    setCustomSteps((prev) => {
      const copy = Array.from(prev);
      copy[idx] = nextDir;
      return copy;
    });
    setPatternId('custom');
  };

  const updateCustomPickAt = (idx: number, nextStep: PickStep): void => {
    setCustomPickSteps((prev) => {
      const copy = Array.from(prev);
      copy[idx] = nextStep;
      return copy;
    });
  };

  const handleAddBuilderStep = (): void => {
    if (playMode === 'strum') {
      if (customSteps.length >= 16) return;
      setCustomSteps((prev) => Array.of(...prev, 'down'));
      setPatternId('custom');
    } else {
      if (customPickSteps.length >= 16) return;
      setCustomPickSteps((prev) => Array.of(...prev, 0));
    }
  };

  const handleRemoveBuilderStep = (): void => {
    setOpenStepMenuIdx(null);
    if (playMode === 'strum') {
      if (customSteps.length <= 1) return;
      setCustomSteps((prev) => prev.slice(0, -1));
      setPatternId('custom');
    } else {
      if (customPickSteps.length <= 1) return;
      setCustomPickSteps((prev) => prev.slice(0, -1));
    }
  };

  const handleRemoveBuilderStepAt = (idx: number): void => {
    setOpenStepMenuIdx(null);
    if (playMode === 'strum') {
      if (customSteps.length <= 1) return;
      setCustomSteps((prev) => prev.filter((_, i) => i !== idx));
      setPatternId('custom');
    } else {
      if (customPickSteps.length <= 1) return;
      setCustomPickSteps((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  const getCompactStepCaption = (step: PickStep): string => {
    const isRu = locale === 'ru';
    if (step === 'down') return isRu ? 'Вниз' : 'Down';
    if (step === 'up') return isRu ? 'Вверх' : 'Up';
    if (step === 'chuck') return isRu ? 'Щелчок' : 'Chuck';
    if (step === 'thump') return isRu ? 'По деке' : 'Thump';
    if (step === 'fan') return isRu ? 'Веер' : 'Fan';
    if (step === 'rasgueado') return isRu ? 'Расгеадо' : 'Rasgueado';
    if (step === 'roll') return isRu ? 'Перекат' : 'Roll';
    if (step === 'mute') return isRu ? 'Глушение' : 'Mute';
    if (step === 'rest') return isRu ? 'Пауза' : 'Rest';
    if (typeof step === 'object') {
      return isRu
        ? `Щипок ${step.map((s) => 4 - s).join('+')}`
        : `Pinch ${step.map((s) => 4 - s).join('+')}`;
    }
    const note = (activeStrings[step] ?? 'C4').replace(/\d+/, '');
    return isRu ? `Стр. #${4 - step} (${note})` : `Str #${4 - step} (${note})`;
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

            <MetronomeControl
              soundEnabled={metronomeSound}
              visualEnabled={metronomeVisual}
              isPlaying={isPlaying}
              subBeatIndex={tick.subBeatIndex}
              onToggleSound={handleToggleMetronomeSound}
              onToggleVisual={() => setMetronomeVisual(!metronomeVisual)}
            />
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

            <div className="flex flex-wrap items-center gap-1.5 font-code text-xs">
              <span className="text-fg-muted">
                {playMode === 'strum' ? t('jam_pattern') : t('jam_mode_pick')}:
              </span>
              {playMode === 'strum' ? (
                <SearchableDropdown
                  autoWidth
                  options={Array.of<DropdownOptionItem>(
                    ...customStrums.map((pat) => ({
                      value: pat.id,
                      label: `★ ${pat.name}`,
                    })),
                    ...REAL_STRUM_PATTERNS.map((pat) => ({
                      value: pat.id,
                      label: pat.name,
                      tooltip: getRhythmPatternTooltip(pat.id, 'strum', locale),
                    })),
                  )}
                  value={patternId}
                  onChange={setPatternId}
                  searchPlaceholder={t('dropdown_search_placeholder')}
                  triggerClassName="w-[235px] sm:w-[270px]"
                  maxHeightClassName="max-h-72"
                  triggerTooltip={(() => {
                    const pat = REAL_STRUM_PATTERNS.find((p) => p.id === patternId);
                    if (!pat) return undefined;
                    const desc = getRhythmPatternTooltip(pat.id, 'strum', locale);
                    return desc ? `${pat.name}\n\n${desc}` : pat.name;
                  })()}
                />
              ) : (
                <SearchableDropdown
                  autoWidth
                  options={Array.of<DropdownOptionItem>(
                    ...customPicks.map((pat) => ({
                      value: pat.id,
                      label: `★ ${pat.name}`,
                    })),
                    ...FINGERPICKING_PATTERNS.map((pat) => ({
                      value: pat.id,
                      label: pat.name,
                      tooltip: getRhythmPatternTooltip(pat.id, 'pick', locale),
                    })),
                  )}
                  value={pickPatternId}
                  onChange={setPickPatternId}
                  searchPlaceholder={t('dropdown_search_placeholder')}
                  triggerClassName="w-[235px] sm:w-[270px]"
                  maxHeightClassName="max-h-72"
                  triggerTooltip={(() => {
                    const pat = FINGERPICKING_PATTERNS.find((p) => p.id === pickPatternId);
                    if (!pat) return undefined;
                    const desc = getRhythmPatternTooltip(pat.id, 'pick', locale);
                    return desc ? `${pat.name}\n\n${desc}` : pat.name;
                  })()}
                />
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
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-fg-secondary font-semibold">
                  {t('jam_custom_builder_btn')}:
                </span>
                <div className="inline-flex items-center gap-1 bg-bg-primary border border-border-subtle rounded px-2 py-0.5">
                  <span className="text-fg-muted">
                    {t('jam_builder_steps_count')}:{' '}
                    <strong className="text-accent-cyan">
                      {playMode === 'strum' ? customSteps.length : customPickSteps.length}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleRemoveBuilderStep}
                    disabled={
                      (playMode === 'strum' ? customSteps.length : customPickSteps.length) <= 1
                    }
                    className="px-1.5 py-0.5 rounded bg-bg-tertiary text-fg-primary hover:text-accent-red cursor-pointer disabled:opacity-35"
                  >
                    {t('jam_builder_remove_step')}
                  </button>
                  <button
                    type="button"
                    onClick={handleAddBuilderStep}
                    disabled={
                      (playMode === 'strum' ? customSteps.length : customPickSteps.length) >= 16
                    }
                    className="px-1.5 py-0.5 rounded bg-bg-tertiary text-fg-primary hover:text-accent-green cursor-pointer disabled:opacity-35"
                  >
                    {t('jam_builder_add_step')}
                  </button>
                </div>
              </div>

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
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                {customSteps.map((dir, idx) => {
                  const strumOptions: Array<{ val: StrumDirection; label: string }> = Array.of(
                    { val: 'down', label: `↓ ${t('step_tip_down')}` },
                    { val: 'up', label: `↑ ${t('step_tip_up')}` },
                    { val: 'chuck', label: `× ${t('step_tip_chuck')}` },
                    { val: 'thump', label: `● ${t('step_tip_thump')}` },
                    { val: 'fan', label: `≋ ${t('step_tip_fan')}` },
                    { val: 'rasgueado', label: `⇶ ${t('step_tip_rasgueado')}` },
                    { val: 'roll', label: `⤸ ${t('step_tip_roll')}` },
                    { val: 'mute', label: `✕ ${t('step_tip_mute')}` },
                    { val: 'rest', label: `— ${t('step_tip_rest')}` },
                  );

                  const symbolColor =
                    dir === 'thump'
                      ? 'text-accent-pink'
                      : dir === 'fan' || dir === 'rasgueado' || dir === 'roll'
                        ? 'text-accent-purple'
                        : dir === 'mute'
                          ? 'text-accent-yellow'
                          : dir === 'rest'
                            ? 'text-fg-muted'
                            : 'text-accent-orange';

                  const isMenuOpen = openStepMenuIdx === idx;

                  return (
                    <div
                      key={`b-step-${idx}`}
                      data-tip={!isMenuOpen ? getStepTooltip(dir) : undefined}
                      className="relative"
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenStepMenuIdx(isMenuOpen ? null : idx);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setOpenStepMenuIdx(isMenuOpen ? null : idx);
                          }
                        }}
                        className={`aspect-square min-h-[104px] p-2 rounded border bg-bg-primary flex flex-col items-center justify-between cursor-pointer select-none transition-colors ${
                          isMenuOpen
                            ? 'border-accent-purple bg-bg-tertiary/40'
                            : 'border-border-strong hover:border-accent-purple'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between text-[10px] text-fg-muted">
                          <span>#{idx + 1}</span>
                          {customSteps.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveBuilderStepAt(idx);
                              }}
                              title={locale === 'ru' ? 'Удалить шаг' : 'Remove step'}
                              className="p-0.5 rounded text-fg-muted hover:text-accent-red cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <span className={`text-4xl font-bold leading-none ${symbolColor}`}>
                          {formatStrumStepSymbol(dir)}
                        </span>

                        <div className="w-full flex items-center justify-center gap-0.5 text-[11px] text-fg-secondary font-medium truncate">
                          <span className="truncate">{getCompactStepCaption(dir)}</span>
                          <ChevronDown className="w-3 h-3 shrink-0 opacity-75" />
                        </div>
                      </div>

                      {isMenuOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute left-0 top-full mt-1 z-50 w-60 max-h-60 overflow-y-auto rounded border border-border-strong bg-bg-secondary shadow-2xl py-1"
                        >
                          {strumOptions.map((opt) => (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => {
                                updateCustomStrumAt(idx, opt.val);
                                setOpenStepMenuIdx(null);
                              }}
                              className={`w-full px-3 py-1.5 text-left text-[11px] hover:bg-bg-tertiary cursor-pointer ${
                                opt.val === dir
                                  ? 'text-accent-orange font-bold bg-bg-primary/60'
                                  : 'text-fg-primary'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                {customPickSteps.map((step, idx) => {
                  const pickOptions = PICK_STEP_CYCLE.map((item) => {
                    const encoded = encodePickStepValue(item);
                    let label = '';
                    if (typeof item === 'string') {
                      label = `${formatStrumStepSymbol(item)} ${getStepTooltip(item)}`;
                    } else if (typeof item === 'object') {
                      const nums = item.map((s) => 4 - s).join('+');
                      label = `[${nums}] ${t('step_tip_pinch')}`;
                    } else {
                      const note = (activeStrings[item] ?? 'C4').replace(/\d+/, '');
                      label = `#${4 - item} (${note}) — ${t('step_tip_string')}`;
                    }
                    return { encoded, label, raw: item };
                  });

                  const isStrumAction = typeof step === 'string';
                  const isPinch = typeof step === 'object';
                  const bigIcon = isStrumAction
                    ? formatStrumStepSymbol(step)
                    : typeof step === 'object'
                      ? step.map((s) => 4 - s).join('+')
                      : `#${4 - step}`;

                  const iconColor =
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
                              : 'text-accent-cyan';

                  const isMenuOpen = openStepMenuIdx === idx;
                  const currentEncoded = encodePickStepValue(step);

                  return (
                    <div
                      key={`p-step-${idx}`}
                      data-tip={!isMenuOpen ? getStepTooltip(step) : undefined}
                      className="relative"
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenStepMenuIdx(isMenuOpen ? null : idx);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setOpenStepMenuIdx(isMenuOpen ? null : idx);
                          }
                        }}
                        className={`aspect-square min-h-[104px] p-2 rounded border bg-bg-primary flex flex-col items-center justify-between cursor-pointer select-none transition-colors ${
                          isMenuOpen
                            ? 'border-accent-cyan bg-bg-tertiary/40'
                            : 'border-border-strong hover:border-accent-cyan'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between text-[10px] text-fg-muted">
                          <span>#{idx + 1}</span>
                          {customPickSteps.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveBuilderStepAt(idx);
                              }}
                              title={locale === 'ru' ? 'Удалить шаг' : 'Remove step'}
                              className="p-0.5 rounded text-fg-muted hover:text-accent-red cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <span
                          className={`${isPinch ? 'text-2xl' : 'text-4xl'} font-bold leading-none ${iconColor}`}
                        >
                          {bigIcon}
                        </span>

                        <div className="w-full flex items-center justify-center gap-0.5 text-[11px] text-fg-secondary font-medium truncate">
                          <span className="truncate">{getCompactStepCaption(step)}</span>
                          <ChevronDown className="w-3 h-3 shrink-0 opacity-75" />
                        </div>
                      </div>

                      {isMenuOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute left-0 top-full mt-1 z-50 w-64 max-h-60 overflow-y-auto rounded border border-border-strong bg-bg-secondary shadow-2xl py-1"
                        >
                          {pickOptions.map((opt) => (
                            <button
                              key={opt.encoded}
                              type="button"
                              onClick={() => {
                                updateCustomPickAt(idx, opt.raw);
                                setOpenStepMenuIdx(null);
                              }}
                              className={`w-full px-3 py-1.5 text-left text-[11px] hover:bg-bg-tertiary cursor-pointer ${
                                opt.encoded === currentEncoded
                                  ? 'text-accent-cyan font-bold bg-bg-primary/60'
                                  : 'text-fg-primary'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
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
