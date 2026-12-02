import {
  AlertTriangle,
  Check,
  Compass,
  Copy,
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
import { LongFretboardSvg } from '../components/LongFretboardSvg';
import { createTranslator, type TranslationKey } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { detectChordsFromFrets } from '../theory/chord-namer';
import {
  calculateChordTension,
  getHarmonicSubstitutions,
  suggestPassingChord,
} from '../theory/chord-substitutions';
import type { HarmonicFunction } from '../types/music';
import { getStandardTunings } from '../utils/preset-toml';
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
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);

  const activeStrings = useMemo(
    () => (tuningId === 'custom' ? customStrings : getStandardTunings()[tuningId]),
    [tuningId, customStrings],
  );

  const { t } = createTranslator(locale);
  const [copied, setCopied] = useState(false);
  const [analyzedSignature, setAnalyzedSignature] = useState<string>('');
  const [progTitleInput, setProgTitleInput] = useState<string>('');
  const [showPickerFretboard, setShowPickerFretboard] = useState(false);
  const [pickerFrets, setPickerFrets] = useState<readonly [number, number, number, number]>(
    Array.of(0, 0, 0, 0) as unknown as readonly [number, number, number, number],
  );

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

  const pickedChordName = useMemo(
    () => detectChordsFromFrets(pickerFrets, activeStrings).at(0) ?? null,
    [pickerFrets, activeStrings],
  );

  const handleCopyFixed = async (): Promise<void> => {
    if (!lastAnalysis) return;
    const fixedText = lastAnalysis.chords.map((c) => c.normalizedSymbol).join(' ');
    await navigator.clipboard.writeText(fixedText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  const handlePlayChain = async (): Promise<void> => {
    if (!lastAnalysis) return;
    for (const item of lastAnalysis.chords) {
      if (item.selectedVoicing) {
        await ukuleleSynth.playChordVoicing(
          item.selectedVoicing.frets,
          activeStrings,
          'down',
          0.025,
        );
        await new Promise((resolve) => window.setTimeout(resolve, 650));
      }
    }
  };
  return (
    <div className="space-y-5">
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

        {/* Единая строка: ввод аккордов -> Разобрать -> Имя прогрессии: [поле] -> В любимые */}
        <form onSubmit={handleSubmit} className="flex flex-col xl:flex-row gap-2">
          <div className="flex items-center gap-2 flex-1">
            <input
              type="text"
              value={progressionInput}
              onChange={(e) => setProgressionInput(e.target.value)}
              placeholder={t('dashboard_quick_placeholder')}
              className="flex-1 px-3 py-2 rounded border border-border-subtle bg-bg-primary font-code text-sm text-fg-primary focus:border-accent-cyan outline-none"
            />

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
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1">
              <span className="font-code text-xs text-fg-muted whitespace-nowrap">
                {t('analyzer_prog_name_label')}
              </span>
              <input
                type="text"
                value={progTitleInput}
                onChange={(e) => handleProgTitleChange(e.target.value)}
                placeholder={t('analyzer_prog_title_placeholder')}
                className="flex-1 min-w-[160px] px-3 py-2 rounded border border-border-subtle bg-bg-primary font-code text-xs text-fg-primary focus:border-accent-pink outline-none"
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
                  <span>+ {pickedChordName}</span>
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
          <div className="p-4 rounded border border-border-subtle bg-bg-secondary flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="font-code text-xs text-fg-muted">{t('analyzer_detected_key')}:</span>
              <span className="px-2.5 py-1 rounded bg-accent-green/15 border border-accent-green/40 font-code text-sm font-bold text-accent-green">
                {lastAnalysis.detectedKey} ({lastAnalysis.keyConfidence}%)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handlePlayChain()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan font-code text-xs hover:bg-accent-cyan/20 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{t('chords_play')}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyFixed()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-subtle bg-bg-tertiary text-fg-primary font-code text-xs hover:border-accent-purple cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-accent-green" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{t('analyzer_copy_fixed')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('jam')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-accent-orange text-bg-primary font-code text-xs font-bold hover:opacity-90 cursor-pointer"
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{t('analyzer_send_to_jam')}</span>
              </button>
            </div>
          </div>

          {lastAnalysis.chords.some((c) => c.wasRespelled) && (
            <div className="p-3 rounded border border-accent-yellow/40 bg-accent-yellow/10 space-y-1">
              {lastAnalysis.chords
                .filter((c) => c.wasRespelled)
                .map((c, idx) => (
                  <div
                    key={`${c.originalInput}-${idx}`}
                    className="flex items-center gap-2 font-code text-xs text-accent-yellow"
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
                  className="min-h-[330px] p-3.5 rounded border border-border-subtle bg-bg-secondary flex flex-col items-center justify-between gap-2.5"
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
                    <ChordDiagramSvg
                      symbol={item.normalizedSymbol}
                      voicing={item.selectedVoicing}
                      tuningStrings={activeStrings}
                      leftHanded={leftHanded}
                      compact
                      showLike
                      showExportSvg
                    />
                  ) : (
                    <div className="py-8 font-code text-sm text-accent-red">
                      {item.normalizedSymbol} (?)
                    </div>
                  )}

                  {/* Шкала гармонического напряжения перенесена под аккорд */}
                  <div className="w-full flex items-center gap-2 font-code text-[10px] text-fg-muted">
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
                    <div className="text-fg-primary font-semibold text-center">
                      {item.notes.join(' · ')}
                    </div>

                    {item.commonNotesWithNext.length > 0 && (
                      <div className="flex items-center justify-center gap-1 text-accent-green">
                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {t('analyzer_common_notes')}:{' '}
                          <strong>{item.commonNotesWithNext.join(', ')}</strong>
                        </span>
                      </div>
                    )}

                    {item.soloScales.length > 0 && (
                      <div className="text-accent-cyan text-center leading-snug break-words">
                        <span className="text-fg-muted">{t('analyzer_solo_scales')}:</span>{' '}
                        {item.soloScales.join(', ')}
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
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
