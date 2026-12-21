import { Chord } from '@tonaljs/tonal';
import {
  AlertTriangle,
  Compass,
  Heart,
  Link2,
  Play,
  Plus,
  Redo2,
  Repeat,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { ChordDiagramSvg } from '../components/ChordDiagramSvg';
import { CircleOfFifthsSvg } from '../components/CircleOfFifthsSvg';
import { KeyScaleDegreesBar } from '../components/KeyScaleDegreesBar';
import { LongFretboardSvg } from '../components/LongFretboardSvg';
import { ModuleGuideBanner } from '../components/ModuleGuideBanner';
import { VoicingBadgesLine } from '../components/VoicingBadgesLine';
import { createTranslator, type TranslationKey } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { generateChordVoicings } from '../theory/chord-generator';
import { detectChordsFromFrets } from '../theory/chord-namer';
import {
  calculateChordTension,
  getHarmonicSubstitutions,
  suggestPassingChord,
} from '../theory/chord-substitutions';
import { getFunctionalHarmonyGroups } from '../theory/functional-harmony';
import { tokenizeProgression } from '../theory/progression-analyzer';
import type { HarmonicFunction } from '../types/music';
import { resolveTuningStrings } from '../utils/preset-toml';
import { theoryWorkerClient } from '../workers/worker-client';

function getFunctionTooltip(fn: HarmonicFunction, locale: 'ru' | 'en'): string {
  if (locale === 'ru') {
    if (fn === 'T') return 'Тоника (T) — устойчивый гармонический центр тональности.';
    if (fn === 'S') return 'Субдоминанта (S) — неустойчивая функция, подготавливающая доминанту.';
    if (fn === 'D') return 'Доминанта (D) — напряжённая функция, стремящаяся разрешиться в тонику.';
    if (fn === 'SD')
      return 'Побочная доминанта (V7/x) — временный доминантсептаккорд к диатонической ступени.';
    return 'Заимствованный аккорд (Modal Interchange) из одноимённого лада.';
  }
  if (fn === 'T') return 'Tonic (T) — stable harmonic home center of the key.';
  if (fn === 'S') return 'Subdominant (S) — prepares the dominant.';
  if (fn === 'D') return 'Dominant (D) — creates tension resolving back to tonic.';
  if (fn === 'SD') return 'Secondary Dominant (V7/x) — temporary dominant to a diatonic degree.';
  return 'Borrowed chord (Modal Interchange) from a parallel mode.';
}

export function AnalyzerView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const bpm = useAppStore((s) => s.bpm);
  const progressionInput = useAppStore((s) => s.progressionInput);
  const setProgressionInput = useAppStore((s) => s.setProgressionInput);
  const lastAnalysis = useAppStore((s) => s.lastAnalysis);
  const saveAnalysisResult = useAppStore((s) => s.saveAnalysisResult);
  const favoriteProgressions = useAppStore((s) => s.favoriteProgressions);
  const addFavoriteProgression = useAppStore((s) => s.addFavoriteProgression);
  const removeFavoriteProgression = useAppStore((s) => s.removeFavoriteProgression);
  const renameFavoriteProgression = useAppStore((s) => s.renameFavoriteProgression);
  const collapsedAnalyzerGuide = useAppStore((s) => s.collapsedAnalyzerGuide);
  const toggleAnalyzerGuide = useAppStore((s) => s.toggleAnalyzerGuide);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setSelectedScale = useAppStore((s) => s.setSelectedScale);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const customTunings = useAppStore((s) => s.customTunings);

  const activeStrings = useMemo(
    () => resolveTuningStrings(tuningId, customStrings, customTunings),
    [tuningId, customStrings, customTunings],
  );

  const { t } = createTranslator(locale);
  const [analyzedSignature, setAnalyzedSignature] = useState<string>('');
  const [progTitleInput, setProgTitleInput] = useState<string>('');
  const [showPickerFretboard, setShowPickerFretboard] = useState(false);
  const [pickerFrets, setPickerFrets] = useState<readonly [number, number, number, number]>(
    Array.of(0, 0, 0, 0) as unknown as readonly [number, number, number, number],
  );
  const [hoveredFuncChords, setHoveredFuncChords] = useState<string[]>([]);

  // Стек истории Undo / Redo для изменений последовательности аккордов
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const lastCommittedChainRef = useRef<string>(progressionInput.trim());

  const currentSignature = `${progressionInput.trim()}|${activeStrings.join('-')}`;
  const isUpToDate = lastAnalysis !== null && analyzedSignature === currentSignature;
  const runAnalysis = async (inputStr: string, recordUndo = false): Promise<void> => {
    const trimmed = inputStr.trim();
    if (!trimmed) return;

    if (recordUndo && lastCommittedChainRef.current && lastCommittedChainRef.current !== trimmed) {
      const prevChain = lastCommittedChainRef.current;
      setUndoStack((prev) => Array.of(...prev.slice(-19), prevChain));
      setRedoStack([]);
    }
    lastCommittedChainRef.current = trimmed;

    const result = await theoryWorkerClient.analyzeProgressionAsync(trimmed, activeStrings);
    saveAnalysisResult(result);
    setAnalyzedSignature(`${trimmed}|${activeStrings.join('-')}`);

    const cleanChain = result.chords.map((c) => c.normalizedSymbol).join(' ');
    const existingFav = useAppStore
      .getState()
      .favoriteProgressions.find((p) => p.progression === cleanChain);
    setProgTitleInput(existingFav ? existingFav.title : `${result.detectedKey} (${cleanChain})`);
  };

  const handleUndo = (): void => {
    const previous = undoStack.at(-1);
    if (!previous) return;
    const current = progressionInput.trim();
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => Array.of(...prev, current));
    setProgressionInput(previous);
    void runAnalysis(previous, false);
  };

  const handleRedo = (): void => {
    const next = redoStack.at(-1);
    if (!next) return;
    const current = progressionInput.trim();
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => Array.of(...prev, current));
    setProgressionInput(next);
    void runAnalysis(next, false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey) || e.code !== 'KeyZ') return;
      const tag = (e.target as HTMLElement | null)?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      e.preventDefault();
      if (e.shiftKey) {
        handleRedo();
      } else {
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    if (progressionInput.trim() && !isUpToDate) {
      void runAnalysis(progressionInput, false);
    } else if (lastAnalysis && !progTitleInput) {
      const cleanChain = lastAnalysis.chords.map((c) => c.normalizedSymbol).join(' ');
      const existingFav = favoriteProgressions.find((p) => p.progression === cleanChain);
      setProgTitleInput(
        existingFav ? existingFav.title : `${lastAnalysis.detectedKey} (${cleanChain})`,
      );
    }
  }, [activeStrings]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (isUpToDate) return;
    void runAnalysis(progressionInput, true);
  };

  const existingFavoriteForChain = useMemo(() => {
    if (!lastAnalysis || lastAnalysis.chords.length === 0) return null;
    const cleanChain = lastAnalysis.chords.map((c) => c.normalizedSymbol).join(' ');
    return favoriteProgressions.find((p) => p.progression === cleanChain) ?? null;
  }, [lastAnalysis, favoriteProgressions]);

  // Мгновенное сохранение изменённого названия любимой прогрессии при вводе
  const handleProgTitleChange = (nextTitle: string): void => {
    setProgTitleInput(nextTitle);
    if (existingFavoriteForChain && nextTitle.trim()) {
      renameFavoriteProgression(existingFavoriteForChain.id, nextTitle);
    }
  };

  // Переключение состояния "В любимые": добавляет или удаляет прогрессию
  const handleToggleFavoriteProgression = (): void => {
    if (!lastAnalysis || lastAnalysis.chords.length === 0) return;
    if (existingFavoriteForChain) {
      removeFavoriteProgression(existingFavoriteForChain.id);
      return;
    }
    const cleanChain = lastAnalysis.chords.map((c) => c.normalizedSymbol).join(' ');
    const finalTitle = progTitleInput.trim() || `${lastAnalysis.detectedKey} (${cleanChain})`;
    addFavoriteProgression({
      id: crypto.randomUUID(),
      title: finalTitle,
      progression: cleanChain,
      tuningId,
      bpm,
      createdAt: Date.now(),
    });
  };

  const handleReplaceChordAt = (index: number, replacementSymbol: string): void => {
    if (!lastAnalysis) return;
    const updatedTokens = lastAnalysis.chords.map((c, idx) =>
      idx === index ? replacementSymbol : c.normalizedSymbol,
    );
    const nextInput = updatedTokens.join(' ');
    setProgressionInput(nextInput);
    void runAnalysis(nextInput, true);
  };

  const handleInsertPassingChord = (afterIndex: number, passingSymbol: string): void => {
    if (!lastAnalysis) return;
    const tokens = lastAnalysis.chords.map((c) => c.normalizedSymbol);
    tokens.splice(afterIndex + 1, 0, passingSymbol);
    const nextInput = tokens.join(' ');
    setProgressionInput(nextInput);
    void runAnalysis(nextInput, true);
  };

  const handleOpenScaleForChord = (chordSymbol: string, rawScaleName: string): void => {
    const baseChord = chordSymbol.split('/').at(0) ?? chordSymbol;
    const tonic = Chord.get(baseChord).tonic ?? 'C';
    setSelectedScale(tonic, rawScaleName.toLowerCase());
    setActiveTab('scales');
  };

  const pickedChordName = useMemo(
    () => detectChordsFromFrets(pickerFrets, activeStrings).at(0) ?? null,
    [pickerFrets, activeStrings],
  );

  /**
   * Вычисляет главные и побочные аккорды по функциональным группам для текущей определённой тональности.
   */
  const detectedKeyParts = (lastAnalysis?.detectedKey ?? 'C major').trim().split(/\s+/);
  const circleTonic = detectedKeyParts.at(0) ?? 'C';
  const circleMode: 'major' | 'minor' = detectedKeyParts.at(1) === 'minor' ? 'minor' : 'major';
  const currentProgressionSymbols = useMemo(
    () => (lastAnalysis?.chords ?? []).map((c) => c.normalizedSymbol),
    [lastAnalysis],
  );

  const harmonyGroups = useMemo(
    () => getFunctionalHarmonyGroups(lastAnalysis?.detectedKey ?? 'C major'),
    [lastAnalysis],
  );

  /**
   * Добавляет выбранный аккорд в цепочку и автоматически запускает полный разбор.
   */
  const handleAppendChordToken = async (chosenChord: string): Promise<void> => {
    const currentTokens = progressionInput.trim().split(/\s+/).filter(Boolean);
    const nextChain = Array.of(...currentTokens, chosenChord).join(' ');
    setProgressionInput(nextChain);
    await runAnalysis(nextChain, true);
  };

  /**
   * Проигрывает актуальный список аккордов из поля ввода без необходимости предварительного разбора.
   */
  const handlePlayChain = async (): Promise<void> => {
    const tokens = tokenizeProgression(progressionInput);
    if (tokens.length === 0) return;

    const cachedByInput = new Map(
      (lastAnalysis?.chords ?? []).map((c) => [c.originalInput.toLowerCase(), c.selectedVoicing]),
    );

    for (const token of tokens) {
      const voicing =
        cachedByInput.get(token.toLowerCase()) ??
        generateChordVoicings(token, activeStrings, 10).at(0) ??
        null;
      if (voicing) {
        await ukuleleSynth.playChordVoicing(voicing.frets, activeStrings, 'down', 0.025);
        await new Promise((resolve) => window.setTimeout(resolve, 650));
      }
    }
  };

  return (
    <div className="space-y-5">
      <ModuleGuideBanner
        title={t('analyzer_guide_title')}
        body={t('analyzer_guide_body')}
        collapsed={collapsedAnalyzerGuide}
        onToggle={toggleAnalyzerGuide}
        accentClass="purple"
      />

      <section className="p-4 rounded border border-border-subtle bg-bg-secondary space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-code text-sm font-bold text-accent-purple">{t('analyzer_title')}</h2>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              data-tip={t('analyzer_undo_hint')}
              className="p-1.5 rounded border border-border-subtle bg-bg-tertiary text-fg-primary hover:border-accent-cyan cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              data-tip={t('analyzer_redo_hint')}
              className="p-1.5 rounded border border-border-subtle bg-bg-tertiary text-fg-primary hover:border-accent-cyan cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowPickerFretboard(!showPickerFretboard)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-accent-cyan hover:border-accent-cyan cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{t('analyzer_fretboard_pick')}</span>
            </button>
          </div>
        </div>

        {/* Единая строка: ввод аккордов -> Прослушать (иконка) -> Разобрать -> Имя прогрессии -> В любимые */}
        <form onSubmit={handleSubmit} className="flex flex-col xl:flex-row gap-2">
          <div className="flex items-center gap-2 xl:flex-[0.82] min-w-0">
            <input
              type="text"
              value={progressionInput}
              onChange={(e) => setProgressionInput(e.target.value)}
              placeholder={t('dashboard_quick_placeholder')}
              className="flex-1 min-w-[130px] px-3 py-2 rounded border border-border-subtle bg-bg-primary font-code text-sm text-fg-primary focus:border-accent-cyan outline-none"
            />

            <button
              type="button"
              disabled={!progressionInput.trim()}
              onClick={() => void handlePlayChain()}
              data-tip={t('chords_play')}
              aria-label={t('chords_play')}
              className="p-2 rounded border border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan hover:bg-accent-cyan/20 cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Play className="w-4 h-4" />
            </button>

            <span
              data-tip={isUpToDate ? t('analyzer_disabled_hint') : t('dashboard_analyze_btn')}
              className="inline-flex shrink-0"
            >
              <button
                type="submit"
                disabled={isUpToDate || !progressionInput.trim()}
                className="px-4 py-2 rounded bg-accent-purple text-bg-primary font-code text-xs font-bold hover:opacity-90 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {t('dashboard_analyze_btn')}
              </button>
            </span>
          </div>

          {lastAnalysis && lastAnalysis.chords.length > 0 && (
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 xl:flex-[1.18] min-w-0">
              <span className="font-code text-xs text-fg-muted whitespace-nowrap">
                {t('analyzer_prog_name_label')}
              </span>
              <input
                type="text"
                value={progTitleInput}
                onChange={(e) => handleProgTitleChange(e.target.value)}
                placeholder={t('analyzer_prog_title_placeholder')}
                className="flex-1 min-w-[140px] px-3 py-2 rounded border border-border-subtle bg-bg-primary font-code text-xs text-fg-primary focus:border-accent-pink outline-none"
              />
              <button
                type="button"
                onClick={handleToggleFavoriteProgression}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded border font-code text-xs shrink-0 cursor-pointer ${
                  existingFavoriteForChain
                    ? 'border-accent-pink bg-accent-pink/15 text-accent-pink font-bold'
                    : 'border-border-subtle bg-bg-tertiary text-fg-primary hover:border-accent-pink'
                }`}
              >
                <Heart
                  className="w-3.5 h-3.5"
                  fill={existingFavoriteForChain ? 'currentColor' : 'none'}
                />
                <span>{t('fav_progressions_save')}</span>
              </button>
            </div>
          )}
        </form>

        {lastAnalysis && lastAnalysis.chords.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-subtle/50">
            <div className="flex items-center gap-2.5">
              <span className="font-code text-xs text-fg-muted">{t('analyzer_detected_key')}:</span>
              <span className="px-2.5 py-1 rounded bg-accent-green/15 border border-accent-green/40 font-code text-xs font-bold text-accent-green">
                {lastAnalysis.detectedKey} ({lastAnalysis.keyConfidence}%)
              </span>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('jam')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-accent-orange text-bg-primary font-code text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>{t('analyzer_send_to_jam')}</span>
            </button>
          </div>
        )}

        <div className="pt-2 border-t border-border-subtle/50 grid grid-cols-1 lg:grid-cols-[1fr_272px] gap-4 items-start">
          <div
            onMouseLeave={() => setHoveredFuncChords([])}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 sm:divide-x sm:divide-border-subtle/60 font-code text-xs"
          >
            <div
              onMouseEnter={() =>
                setHoveredFuncChords(
                  Array.of(...harmonyGroups.tonicMain, ...harmonyGroups.tonicGroup).map(
                    (i) => i.symbol,
                  ),
                )
              }
              className="sm:pr-3 space-y-2"
            >
              <div className="space-y-1.5">
                <div className="text-[11px] text-fg-muted">{t('analyzer_func_t_label')}:</div>
                <div className="flex flex-wrap gap-1">
                  {harmonyGroups.tonicMain.map((item) => (
                    <button
                      key={`add-t-${item.symbol}`}
                      type="button"
                      onMouseEnter={(e) => {
                        e.stopPropagation();
                        setHoveredFuncChords(Array.of(item.symbol));
                      }}
                      data-tip={`${t('analyzer_func_t_tip')} (${item.roman})`}
                      onClick={() => void handleAppendChordToken(item.symbol)}
                      className="px-2 py-1 rounded border border-accent-orange/45 bg-accent-orange/10 text-accent-orange font-semibold hover:bg-accent-orange/20 cursor-pointer"
                    >
                      {item.symbol}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-1.5 border-t border-border-subtle/40">
                <div className="text-[11px] text-fg-muted">{t('analyzer_group_t_label')}:</div>
                <div className="flex flex-wrap gap-1">
                  {harmonyGroups.tonicGroup.map((item) => (
                    <button
                      key={`add-tg-${item.symbol}`}
                      type="button"
                      onMouseEnter={(e) => {
                        e.stopPropagation();
                        setHoveredFuncChords(Array.of(item.symbol));
                      }}
                      data-tip={`${t('analyzer_group_t_tip')} (${item.roman})`}
                      onClick={() => void handleAppendChordToken(item.symbol)}
                      className="px-2 py-0.5 rounded border border-accent-orange/35 bg-bg-primary text-accent-orange/90 hover:border-accent-orange cursor-pointer"
                    >
                      {item.symbol}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              onMouseEnter={() =>
                setHoveredFuncChords(
                  Array.of(...harmonyGroups.subdominantMain, ...harmonyGroups.subdominantGroup).map(
                    (i) => i.symbol,
                  ),
                )
              }
              className="sm:px-3 space-y-2"
            >
              <div className="space-y-1.5">
                <div className="text-[11px] text-fg-muted">{t('analyzer_func_s_label')}:</div>
                <div className="flex flex-wrap gap-1">
                  {harmonyGroups.subdominantMain.map((item) => (
                    <button
                      key={`add-s-${item.symbol}`}
                      type="button"
                      onMouseEnter={(e) => {
                        e.stopPropagation();
                        setHoveredFuncChords(Array.of(item.symbol));
                      }}
                      data-tip={`${t('analyzer_func_s_tip')} (${item.roman})`}
                      onClick={() => void handleAppendChordToken(item.symbol)}
                      className="px-2 py-1 rounded border border-accent-cyan/45 bg-accent-cyan/10 text-accent-cyan font-semibold hover:bg-accent-cyan/20 cursor-pointer"
                    >
                      {item.symbol}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-1.5 border-t border-border-subtle/40">
                <div className="text-[11px] text-fg-muted">{t('analyzer_group_s_label')}:</div>
                <div className="flex flex-wrap gap-1">
                  {harmonyGroups.subdominantGroup.map((item) => (
                    <button
                      key={`add-sg-${item.symbol}`}
                      type="button"
                      onMouseEnter={(e) => {
                        e.stopPropagation();
                        setHoveredFuncChords(Array.of(item.symbol));
                      }}
                      data-tip={`${t('analyzer_group_s_tip')} (${item.roman})`}
                      onClick={() => void handleAppendChordToken(item.symbol)}
                      className="px-2 py-0.5 rounded border border-accent-cyan/35 bg-bg-primary text-accent-cyan/90 hover:border-accent-cyan cursor-pointer"
                    >
                      {item.symbol}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              onMouseEnter={() =>
                setHoveredFuncChords(
                  Array.of(...harmonyGroups.dominantMain, ...harmonyGroups.dominantGroup).map(
                    (i) => i.symbol,
                  ),
                )
              }
              className="sm:pl-3 space-y-2"
            >
              <div className="space-y-1.5">
                <div className="text-[11px] text-fg-muted">{t('analyzer_func_d_label')}:</div>
                <div className="flex flex-wrap gap-1">
                  {harmonyGroups.dominantMain.map((item) => (
                    <button
                      key={`add-d-${item.symbol}`}
                      type="button"
                      onMouseEnter={(e) => {
                        e.stopPropagation();
                        setHoveredFuncChords(Array.of(item.symbol));
                      }}
                      data-tip={`${t('analyzer_func_d_tip')} (${item.roman})`}
                      onClick={() => void handleAppendChordToken(item.symbol)}
                      className="px-2 py-1 rounded border border-accent-green/45 bg-accent-green/10 text-accent-green font-semibold hover:bg-accent-green/20 cursor-pointer"
                    >
                      {item.symbol}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-1.5 border-t border-border-subtle/40">
                <div className="text-[11px] text-fg-muted">{t('analyzer_group_d_label')}:</div>
                <div className="flex flex-wrap gap-1">
                  {harmonyGroups.dominantGroup.map((item) => (
                    <button
                      key={`add-dg-${item.symbol}`}
                      type="button"
                      onMouseEnter={(e) => {
                        e.stopPropagation();
                        setHoveredFuncChords(Array.of(item.symbol));
                      }}
                      data-tip={`${t('analyzer_group_d_tip')} (${item.roman})`}
                      onClick={() => void handleAppendChordToken(item.symbol)}
                      className="px-2 py-0.5 rounded border border-accent-green/35 bg-bg-primary text-accent-green/90 hover:border-accent-green cursor-pointer"
                    >
                      {item.symbol}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <CircleOfFifthsSvg
            selectedTonic={circleTonic}
            selectedMode={circleMode}
            highlightedChords={currentProgressionSymbols}
            previewChords={hoveredFuncChords}
          />
        </div>

        {showPickerFretboard && (
          <div className="pt-3 border-t border-border-subtle space-y-2">
            <div className="flex items-center justify-between font-code text-xs">
              <span className="text-fg-muted">
                {locale === 'ru' ? 'Аккорд' : 'Detected'}:{' '}
                <strong className="text-accent-green">{pickedChordName ?? '--'}</strong>
              </span>
              {pickedChordName && (
                <button
                  type="button"
                  onClick={() => {
                    const next = `${progressionInput.trim()} ${pickedChordName}`.trim();
                    setProgressionInput(next);
                    void runAnalysis(next, true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-accent-green text-bg-primary font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{pickedChordName}</span>
                </button>
              )}
            </div>
            <LongFretboardSvg
              tuningStrings={activeStrings}
              fretCount={12}
              leftHanded={leftHanded}
              selectedFrets={pickerFrets}
              onToggleFret={(sIdx, fret) => {
                const copy = Array.from(pickerFrets);
                copy[sIdx] = copy[sIdx] === fret && fret !== 0 ? 0 : fret;
                setPickerFrets(copy as unknown as readonly [number, number, number, number]);
              }}
            />
          </div>
        )}
      </section>

      {lastAnalysis && lastAnalysis.chords.length > 0 && (
        <>
          <KeyScaleDegreesBar detectedKey={lastAnalysis.detectedKey} chords={lastAnalysis.chords} />

          {lastAnalysis.chords.some((c) => c.wasRespelled) && (
            <div className="p-3 rounded border border-accent-yellow/40 bg-accent-yellow/10 space-y-1">
              {lastAnalysis.chords
                .filter((c) => c.wasRespelled)
                .map((c, idx) => (
                  <div
                    key={`${c.originalInput}-${idx}`}
                    data-tip={t('analyzer_respell_beginner_tip')}
                    className="flex items-center gap-2 font-code text-xs text-accent-yellow cursor-help"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      <strong>{c.originalInput}</strong> → <strong>{c.normalizedSymbol}</strong>:{' '}
                      {c.respellReasonKey ? t(c.respellReasonKey as TranslationKey) : ''}
                    </span>
                  </div>
                ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {lastAnalysis.chords.map((item, idx) => {
              const subs = getHarmonicSubstitutions(item.normalizedSymbol);
              const nextItem = lastAnalysis.chords.at(idx + 1);
              const passingChord = nextItem ? suggestPassingChord(nextItem.normalizedSymbol) : null;
              const tension = calculateChordTension(item.normalizedSymbol);
              const romanHint =
                locale === 'ru'
                  ? `Ступень ${item.romanNumeral} в тональности ${lastAnalysis.detectedKey}`
                  : `Scale degree ${item.romanNumeral} in ${lastAnalysis.detectedKey}`;

              return (
                <div
                  key={`${item.normalizedSymbol}-${idx}`}
                  className="min-h-[330px] p-3.5 rounded border border-border-subtle bg-bg-secondary flex flex-col items-center gap-2.5"
                >
                  <div className="w-full flex items-center justify-between font-code text-xs">
                    <span
                      data-tip={romanHint}
                      className="px-2 py-0.5 rounded bg-bg-tertiary text-accent-pink font-bold cursor-help"
                    >
                      {item.romanNumeral}
                    </span>
                    <span
                      data-tip={getFunctionTooltip(item.harmonicFunction, locale)}
                      className="px-1.5 py-0.5 rounded bg-bg-primary text-fg-secondary cursor-help"
                    >
                      [{item.harmonicFunction}]
                    </span>
                  </div>

                  {item.selectedVoicing ? (
                    <div className="flex flex-col items-center gap-1.5">
                      <ChordDiagramSvg
                        symbol={item.normalizedSymbol}
                        voicing={item.selectedVoicing}
                        tuningStrings={activeStrings}
                        leftHanded={leftHanded}
                        compact
                        showLike
                        showExportSvg
                      />
                      <div className="min-h-[14px] flex items-center justify-center">
                        <VoicingBadgesLine
                          symbol={item.normalizedSymbol}
                          frets={item.selectedVoicing.frets}
                          tuningStrings={activeStrings}
                          t={t}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="py-8 font-code text-sm text-accent-red">
                      {item.normalizedSymbol} (?)
                    </div>
                  )}

                  {/* Шкала гармонического напряжения и нижний блок выровнены по верхнему краю */}
                  <div className="w-full space-y-2.5">
                    <div
                      data-tip={t('analyzer_tension_tip')}
                      className="w-full flex items-center gap-2 font-code text-[10px] text-fg-muted cursor-help"
                    >
                      <span>{t('analyzer_tension_label')}:</span>
                      <div className="flex-1 h-1.5 rounded bg-bg-primary overflow-hidden">
                        <div
                          style={{ width: `${tension.percent}%` }}
                          className={`h-full ${
                            tension.level === 'high'
                              ? 'bg-accent-red'
                              : tension.level === 'medium'
                                ? 'bg-accent-orange'
                                : 'bg-accent-green'
                          }`}
                        />
                      </div>
                    </div>

                    <div className="w-full space-y-1.5 pt-2 border-t border-border-subtle/70 font-code text-xs">
                      <div
                        data-tip={t('analyzer_notes_tip')}
                        className="text-fg-primary font-semibold text-center cursor-help"
                      >
                        {item.notes.join(' · ')}
                      </div>

                      {item.commonNotesWithNext.length > 0 && (
                        <div
                          data-tip={t('analyzer_common_notes_tip')}
                          className="flex items-center justify-center gap-1 text-accent-green cursor-help"
                        >
                          <Link2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {t('analyzer_common_notes')}:{' '}
                            <strong>{item.commonNotesWithNext.join(', ')}</strong>
                          </span>
                        </div>
                      )}

                      {item.soloScales.length > 0 && (
                        <div
                          data-tip={t('analyzer_solo_scales_tip')}
                          className="pt-0.5 flex flex-wrap items-center justify-center gap-1 cursor-help"
                        >
                          <span className="text-fg-muted">{t('analyzer_solo_scales')}:</span>
                          {item.soloScales.map((scaleOpt) => (
                            <button
                              key={scaleOpt}
                              type="button"
                              onClick={() =>
                                handleOpenScaleForChord(item.normalizedSymbol, scaleOpt)
                              }
                              className="px-1.5 py-0.5 rounded border border-border-subtle bg-bg-primary text-[11px] text-accent-cyan hover:border-accent-cyan cursor-pointer"
                            >
                              {scaleOpt}
                            </button>
                          ))}
                        </div>
                      )}

                      {subs.length > 0 && (
                        <div
                          data-tip={t('analyzer_subs_hint')}
                          className="pt-1 flex flex-wrap items-center justify-center gap-1 cursor-help"
                        >
                          <Sparkles className="w-3 h-3 text-accent-orange shrink-0" />
                          {subs.map((subSym) => (
                            <button
                              key={subSym}
                              type="button"
                              onClick={() => handleReplaceChordAt(idx, subSym)}
                              className="px-1.5 py-0.5 rounded border border-border-subtle bg-bg-primary text-[11px] text-accent-orange hover:border-accent-orange cursor-pointer"
                            >
                              {subSym}
                            </button>
                          ))}
                        </div>
                      )}

                      {passingChord && (
                        <div
                          data-tip={t('analyzer_passing_hint')}
                          className="flex items-center justify-center gap-1 text-[11px] text-fg-muted cursor-help"
                        >
                          <span>{t('analyzer_passing_label')}:</span>
                          <button
                            type="button"
                            onClick={() => handleInsertPassingChord(idx, passingChord)}
                            className="px-1.5 py-0.5 rounded border border-border-subtle bg-bg-primary text-accent-purple hover:border-accent-purple cursor-pointer"
                          >
                            + {passingChord}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
