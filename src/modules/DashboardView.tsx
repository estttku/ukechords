import {
  Activity,
  ArrowRight,
  Check,
  Copy,
  Database,
  Download,
  HardDrive,
  HelpCircle,
  Pencil,
  Play,
  Smartphone,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { ChordDiagramSvg } from '../components/ChordDiagramSvg';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { generateChordVoicings } from '../theory/chord-generator';
import { getNoteMidiCached, midiToFrequency } from '../theory/fretboard-math';
import type { ChordVoicing } from '../types/music';
import { exportWorkspaceJson, parseWorkspaceBackupJson } from '../utils/db-backup';
import {
  getStandardTunings,
  parsePresetFromToml,
  serializePresetToToml,
} from '../utils/preset-toml';
import { theoryWorkerClient } from '../workers/worker-client';

/**
 * Отображает стартовый экран быстрого доступа (Workspace / Dashboard).
 */
export function DashboardView(): ReactNode {
  const hasHydrated = useAppStore((s) => s.hasHydrated);
  const localSheets = useAppStore((s) => s.localSheets);
  const markSheetOpened = useAppStore((s) => s.markSheetOpened);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const locale = useAppStore((s) => s.locale);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const bpm = useAppStore((s) => s.bpm);
  const progressionInput = useAppStore((s) => s.progressionInput);
  const setProgressionInput = useAppStore((s) => s.setProgressionInput);
  const saveAnalysisResult = useAppStore((s) => s.saveAnalysisResult);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setTuningId = useAppStore((s) => s.setTuningId);
  const setCustomStrings = useAppStore((s) => s.setCustomStrings);
  const setBpm = useAppStore((s) => s.setBpm);
  const history = useAppStore((s) => s.history);
  const favorites = useAppStore((s) => s.favorites);
  const toggleFavoriteChord = useAppStore((s) => s.toggleFavoriteChord);
  const favoriteProgressions = useAppStore((s) => s.favoriteProgressions);
  const addFavoriteProgression = useAppStore((s) => s.addFavoriteProgression);
  const removeFavoriteProgression = useAppStore((s) => s.removeFavoriteProgression);
  const customStrums = useAppStore((s) => s.customStrums);
  const customPicks = useAppStore((s) => s.customPicks);
  const addCustomStrum = useAppStore((s) => s.addCustomStrum);
  const addCustomPick = useAppStore((s) => s.addCustomPick);
  const restoreFromBackup = useAppStore((s) => s.restoreFromBackup);
  const dismissedOfflineHint = useAppStore((s) => s.dismissedOfflineHint);
  const dismissedPwaHint = useAppStore((s) => s.dismissedPwaHint);
  const dismissOfflineHint = useAppStore((s) => s.dismissOfflineHint);
  const dismissPwaHint = useAppStore((s) => s.dismissPwaHint);

  const activeStrings = useMemo(
    () => (tuningId === 'custom' ? customStrings : getStandardTunings()[tuningId]),
    [tuningId, customStrings],
  );

  const { t } = createTranslator(locale);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showTomlHelp, setShowTomlHelp] = useState(false);
  const [showBackupHelp, setShowBackupHelp] = useState(false);
  const [hideOfflineSession, setHideOfflineSession] = useState(false);
  const [hidePwaSession, setHidePwaSession] = useState(false);
  const [neverShowOffline, setNeverShowOffline] = useState(false);
  const [neverShowPwa, setNeverShowPwa] = useState(false);

  // Чекбоксы выборочного экспорта в TOML
  const [incTuning, setIncTuning] = useState(true);
  const [incBpm, setIncBpm] = useState(true);
  const [incFavChords, setIncFavChords] = useState(true);
  const [incFavProgs, setIncFavProgs] = useState(true);
  const [incCustomRhythms, setIncCustomRhythms] = useState(true);

  const showTempStatus = (msg: string): void => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 3200);
  };

  const handleQuickAnalyze = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (!progressionInput.trim()) return;
    setIsAnalyzing(true);
    try {
      const result = await theoryWorkerClient.analyzeProgressionAsync(
        progressionInput,
        activeStrings,
      );
      saveAnalysisResult(result);
      setActiveTab('analyzer');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const buildSelectedToml = (): string => {
    const uniqueFavSymbols = Array.from(new Set(favorites.map((f) => f.symbol)));
    return serializePresetToToml({
      version: 1,
      title: 'UkeChords Preset',
      tuningId: incTuning ? tuningId : undefined,
      customStrings: incTuning && tuningId === 'custom' ? customStrings : undefined,
      bpm: incBpm ? bpm : undefined,
      favoriteChords: incFavChords ? uniqueFavSymbols : undefined,
      favoriteProgressions: incFavProgs
        ? favoriteProgressions.map((p) => ({
            title: p.title,
            progression: p.progression,
            tuningId: p.tuningId,
            bpm: p.bpm,
          }))
        : undefined,
      customStrums: incCustomRhythms
        ? customStrums.map((s) => ({ name: s.name, steps: Array.from(s.steps) }))
        : undefined,
      customPicks: incCustomRhythms
        ? customPicks.map((p) => ({
            name: p.name,
            stringSequence: p.stringSequence.map((s) =>
              typeof s === 'object' ? Array.from(s) : s,
            ),
          }))
        : undefined,
    });
  };

  const handleCopyToml = async (): Promise<void> => {
    await navigator.clipboard.writeText(buildSelectedToml());
    showTempStatus(t('preset_copied'));
  };

  const handleDownloadToml = (): void => {
    const blob = new Blob(Array.of(buildSelectedToml()), { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ukechords-preset.toml';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportTomlFile = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.item(0);
    if (!file) return;
    const parsed = parsePresetFromToml(await file.text());
    if (!parsed) {
      showTempStatus(t('preset_invalid'));
      return;
    }
    const importedParts: string[] = [];
    const targetTuning = parsed.tuningId ?? tuningId;
    const targetStrings =
      targetTuning === 'custom'
        ? (parsed.customStrings ?? customStrings)
        : getStandardTunings()[targetTuning];

    if (parsed.tuningId !== undefined) {
      if (parsed.tuningId === 'custom' && parsed.customStrings) {
        setCustomStrings(parsed.customStrings);
      } else {
        setTuningId(parsed.tuningId);
      }
      importedParts.push(
        locale === 'ru' ? `Строй: ${parsed.tuningId}` : `Tuning: ${parsed.tuningId}`,
      );
    }
    if (parsed.bpm !== undefined) {
      setBpm(parsed.bpm);
      importedParts.push(`${parsed.bpm} BPM`);
    }
    if (parsed.favoriteChords && parsed.favoriteChords.length > 0) {
      let addedChords = 0;
      for (const sym of parsed.favoriteChords) {
        const firstVoicing = generateChordVoicings(sym, targetStrings, 8).at(0);
        if (!firstVoicing) continue;
        const favId = `${sym}_${targetTuning}_${firstVoicing.frets.join('-')}`;
        if (!useAppStore.getState().favorites.some((f) => f.id === favId)) {
          toggleFavoriteChord({
            id: favId,
            symbol: sym,
            tuningId: targetTuning,
            frets: firstVoicing.frets,
            createdAt: Date.now(),
          });
          addedChords += 1;
        }
      }
      if (addedChords > 0) {
        importedParts.push(locale === 'ru' ? `Аккордов: ${addedChords}` : `Chords: ${addedChords}`);
      }
    }
    if (parsed.favoriteProgressions && parsed.favoriteProgressions.length > 0) {
      for (const item of parsed.favoriteProgressions) {
        addFavoriteProgression({
          id: crypto.randomUUID(),
          title: item.title,
          progression: item.progression,
          tuningId: item.tuningId,
          bpm: item.bpm,
          createdAt: Date.now(),
        });
      }
      importedParts.push(
        locale === 'ru'
          ? `Прогрессий: ${parsed.favoriteProgressions.length}`
          : `Progressions: ${parsed.favoriteProgressions.length}`,
      );
    }
    if (parsed.customStrums && parsed.customStrums.length > 0) {
      for (const s of parsed.customStrums) {
        addCustomStrum({ id: crypto.randomUUID(), name: s.name, steps: s.steps });
      }
      importedParts.push(
        locale === 'ru'
          ? `Боёв: ${parsed.customStrums.length}`
          : `Strums: ${parsed.customStrums.length}`,
      );
    }
    if (parsed.customPicks && parsed.customPicks.length > 0) {
      for (const p of parsed.customPicks) {
        addCustomPick({ id: crypto.randomUUID(), name: p.name, stringSequence: p.stringSequence });
      }
      importedParts.push(
        locale === 'ru'
          ? `Переборов: ${parsed.customPicks.length}`
          : `Picks: ${parsed.customPicks.length}`,
      );
    }

    const summary = importedParts.length > 0 ? ` (${importedParts.join(', ')})` : '';
    showTempStatus(`OK: ${parsed.title}${summary}`);
    e.target.value = '';
  };
  const handleExportJsonBackup = (): void => {
    const state = useAppStore.getState();
    const json = exportWorkspaceJson({
      theme: state.theme,
      locale: state.locale,
      tuningId: state.tuningId,
      customStrings: state.customStrings,
      leftHanded: state.leftHanded,
      bpm: state.bpm,
      history: state.history,
      localSheets: state.localSheets,
      favorites: state.favorites,
      favoriteProgressions: state.favoriteProgressions,
    });
    const blob = new Blob(Array.of(json), { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ukechords-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonBackup = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.item(0);
    if (!file) return;
    const restored = parseWorkspaceBackupJson(await file.text());
    if (!restored) {
      showTempStatus(t('preset_invalid'));
      return;
    }
    restoreFromBackup(restored);
    showTempStatus(t('backup_success'));
  };

  const showOfflineCard = hasHydrated && !dismissedOfflineHint && !hideOfflineSession;
  const showPwaCard = hasHydrated && !dismissedPwaHint && !hidePwaSession;

  return (
    <div className="space-y-6">
      {(showOfflineCard || showPwaCard) && (
        <div
          className={`grid grid-cols-1 ${showOfflineCard && showPwaCard ? 'lg:grid-cols-2' : ''} gap-4`}
        >
          {showOfflineCard && (
            <section className="p-4 rounded border border-accent-cyan/40 bg-bg-secondary flex flex-col justify-between gap-3 font-code text-xs">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-accent-cyan font-bold">
                    <HardDrive className="w-4 h-4 shrink-0" />
                    <span>{t('hint_offline_title')}</span>
                  </div>
                  <button
                    type="button"
                    title={t('hint_close')}
                    onClick={() => {
                      if (neverShowOffline) dismissOfflineHint();
                      setHideOfflineSession(true);
                    }}
                    className="p-1 rounded text-fg-muted hover:text-accent-red cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-fg-secondary leading-relaxed text-[11px]">
                  {t('hint_offline_body')}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border-subtle/60">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-fg-muted hover:text-fg-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={neverShowOffline}
                    onChange={(e) => setNeverShowOffline(e.target.checked)}
                    className="accent-accent-cyan cursor-pointer"
                  />
                  <span>{t('hint_dont_show_again')}</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (neverShowOffline) dismissOfflineHint();
                    setHideOfflineSession(true);
                  }}
                  className="px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary text-[11px] text-fg-primary hover:border-accent-cyan cursor-pointer"
                >
                  {t('hint_close')}
                </button>
              </div>
            </section>
          )}

          {showPwaCard && (
            <section className="p-4 rounded border border-accent-purple/40 bg-bg-secondary flex flex-col justify-between gap-3 font-code text-xs">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-accent-green font-bold">
                    <Smartphone className="w-4 h-4 shrink-0" />
                    <span>{t('hint_pwa_title')}</span>
                  </div>
                  <button
                    type="button"
                    title={t('hint_close')}
                    onClick={() => {
                      if (neverShowPwa) dismissPwaHint();
                      setHidePwaSession(true);
                    }}
                    className="p-1 rounded text-fg-muted hover:text-accent-red cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-fg-secondary leading-relaxed text-[11px] space-y-0.5">
                  {t('hint_pwa_body')
                    .split('\n')
                    .map((line, idx) => (
                      <div key={`pwa-line-${idx}`}>{line}</div>
                    ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border-subtle/60">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-fg-muted hover:text-fg-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={neverShowPwa}
                    onChange={(e) => setNeverShowPwa(e.target.checked)}
                    className="accent-accent-purple cursor-pointer"
                  />
                  <span>{t('hint_dont_show_again')}</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (neverShowPwa) dismissPwaHint();
                    setHidePwaSession(true);
                  }}
                  className="px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary text-[11px] text-fg-primary hover:border-accent-purple cursor-pointer"
                >
                  {t('hint_close')}
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Виджет быстрого анализа прогрессии */}
      <section className="p-4 sm:p-5 rounded border border-border-subtle bg-bg-secondary">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-code text-sm font-bold text-accent-purple">
            {t('dashboard_quick_analyze')}
          </h2>
          <span className="font-code text-[11px] text-fg-muted">{activeStrings.join(' - ')}</span>
        </div>

        <form onSubmit={handleQuickAnalyze} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={progressionInput}
            onChange={(e) => setProgressionInput(e.target.value)}
            placeholder={t('dashboard_quick_placeholder')}
            className="flex-1 px-3 py-2 rounded border border-border-subtle bg-bg-primary font-code text-sm text-fg-primary focus:border-accent-cyan outline-none"
          />
          <button
            type="submit"
            disabled={isAnalyzing || !progressionInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-accent-purple text-bg-primary font-code text-xs font-bold hover:opacity-90 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>{t('dashboard_analyze_btn')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Блок проверки колков и обмена настройками */}
        <section className="p-4 rounded border border-border-subtle bg-bg-secondary flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-code text-xs font-bold text-accent-cyan">
                {t('dashboard_tuner_card')}
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('tuner')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-accent-green/40 bg-accent-green/10 text-accent-green font-code text-xs hover:bg-accent-green/20 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>{t('dashboard_open_tuner')}</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {activeStrings.map((note, idx) => (
                <button
                  key={`${note}-${idx}`}
                  type="button"
                  onClick={() =>
                    void ukuleleSynth.playFrequency(
                      midiToFrequency(getNoteMidiCached(note)),
                      0,
                      0.35,
                    )
                  }
                  title={t('tuner_hint_tone')}
                  className="flex flex-col items-center p-2.5 rounded border border-border-subtle bg-bg-primary hover:border-accent-cyan cursor-pointer group"
                >
                  <span className="text-[10px] font-code text-fg-muted">STR {4 - idx}</span>
                  <span className="font-code text-sm font-bold text-fg-primary group-hover:text-accent-cyan my-0.5">
                    {note}
                  </span>
                  <Play className="w-3 h-3 text-accent-green" />
                </button>
              ))}
            </div>
          </div>

          {/* Обмен настройками (TOML) + JSON бэкап */}
          <div className="pt-3 border-t border-border-subtle space-y-2.5">
            <div className="flex items-center gap-1.5">
              <span className="font-code text-xs font-semibold text-fg-primary">
                {t('dashboard_preset_io')}
              </span>
              <button
                type="button"
                onClick={() => setShowTomlHelp(!showTomlHelp)}
                title={t('preset_help_tooltip')}
                className="text-accent-cyan hover:text-accent-purple cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>

            {showTomlHelp && (
              <p className="p-2 rounded border border-accent-cyan/30 bg-bg-primary font-code text-[11px] text-fg-secondary leading-relaxed">
                {t('preset_help_tooltip')}
              </p>
            )}

            <div className="grid grid-cols-2 gap-1.5 font-code text-[11px] text-fg-secondary">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incTuning}
                  onChange={(e) => setIncTuning(e.target.checked)}
                  className="accent-accent-purple"
                />
                <span>{t('preset_include_tuning')}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incBpm}
                  onChange={(e) => setIncBpm(e.target.checked)}
                  className="accent-accent-purple"
                />
                <span>{t('preset_include_bpm')}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incFavChords}
                  onChange={(e) => setIncFavChords(e.target.checked)}
                  className="accent-accent-purple"
                />
                <span>{t('preset_include_fav_chords')}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incFavProgs}
                  onChange={(e) => setIncFavProgs(e.target.checked)}
                  className="accent-accent-purple"
                />
                <span>{t('preset_include_fav_progs')}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer col-span-2">
                <input
                  type="checkbox"
                  checked={incCustomRhythms}
                  onChange={(e) => setIncCustomRhythms(e.target.checked)}
                  className="accent-accent-purple"
                />
                <span>{t('preset_include_custom_rhythm')}</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyToml()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-purple cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>{t('preset_export_toml')}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadToml}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-purple cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>{t('preset_download_toml')}</span>
              </button>
              <label className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-purple cursor-pointer">
                <Upload className="w-3 h-3" />
                <span>{t('preset_import_toml')}</span>
                <input
                  type="file"
                  accept=".toml,text/plain"
                  onChange={(e) => void handleImportTomlFile(e)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="pt-2 border-t border-border-subtle/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-code text-[11px] text-fg-muted">
                  <Database className="w-3 h-3" />
                  <span>{t('backup_title')}</span>
                  <button
                    type="button"
                    onClick={() => setShowBackupHelp(!showBackupHelp)}
                    title={t('backup_help_tooltip')}
                    className="text-accent-cyan hover:text-accent-purple cursor-pointer ml-0.5"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportJsonBackup}
                    className="px-2 py-0.5 rounded border border-border-subtle bg-bg-primary font-code text-[11px] text-fg-secondary hover:border-accent-cyan cursor-pointer"
                  >
                    {t('backup_export')}
                  </button>
                  <label className="px-2 py-0.5 rounded border border-border-subtle bg-bg-primary font-code text-[11px] text-fg-secondary hover:border-accent-cyan cursor-pointer">
                    <span>{t('backup_import')}</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => void handleImportJsonBackup(e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {showBackupHelp && (
                <p className="p-2 rounded border border-accent-cyan/30 bg-bg-primary font-code text-[11px] text-fg-secondary leading-relaxed">
                  {t('backup_help_tooltip')}
                </p>
              )}
            </div>

            {statusMessage && (
              <div className="flex items-center gap-1 font-code text-[11px] text-accent-green">
                <Check className="w-3 h-3" />
                <span>{statusMessage}</span>
              </div>
            )}
          </div>
        </section>

        {/* Блок "Любимые прогрессии" */}
        <section className="p-4 rounded border border-border-subtle bg-bg-secondary">
          <h3 className="font-code text-xs font-bold text-accent-pink mb-3">
            {t('fav_progressions_title')} ({favoriteProgressions.length})
          </h3>
          {favoriteProgressions.length === 0 ? (
            <p className="font-code text-xs text-fg-muted py-6 text-center">
              {t('fav_progressions_empty')}
            </p>
          ) : (
            <ul className="space-y-2 max-h-72 overflow-y-auto">
              {favoriteProgressions.map((fav) => (
                <li
                  key={fav.id}
                  className="p-2.5 rounded border border-border-subtle bg-bg-primary space-y-1 font-code text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-accent-cyan truncate">{fav.title}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        title={locale === 'ru' ? 'Редактировать в Анализаторе' : 'Edit in Analyzer'}
                        onClick={() => {
                          setTuningId(fav.tuningId);
                          setBpm(fav.bpm);
                          setProgressionInput(fav.progression);
                          setActiveTab('analyzer');
                        }}
                        className="text-fg-muted hover:text-accent-yellow cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title="Удалить"
                        onClick={() => removeFavoriteProgression(fav.id)}
                        className="text-fg-muted hover:text-accent-red cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTuningId(fav.tuningId);
                      setBpm(fav.bpm);
                      setProgressionInput(fav.progression);
                      setActiveTab('analyzer');
                    }}
                    className="w-full text-left flex items-center justify-between text-fg-primary hover:text-accent-purple cursor-pointer"
                  >
                    <span className="truncate">{fav.progression}</span>
                    <span className="text-[10px] text-fg-muted ml-2">
                      [{fav.tuningId} · {fav.bpm} BPM]
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Недавние разборы */}
        <section className="p-4 rounded border border-border-subtle bg-bg-secondary">
          <h3 className="font-code text-xs font-bold text-accent-orange mb-3">
            {t('dashboard_recent_sessions')}
          </h3>
          {history.length === 0 ? (
            <p className="font-code text-xs text-fg-muted py-6 text-center">
              {t('dashboard_no_history')}
            </p>
          ) : (
            <ul className="space-y-1.5 max-h-72 overflow-y-auto">
              {history.map((item) => {
                const chainText = item.chords.map((c) => c.normalizedSymbol).join(' ');
                return (
                  <li key={item.timestamp}>
                    <button
                      type="button"
                      onClick={() => {
                        setProgressionInput(chainText);
                        saveAnalysisResult(item);
                        setActiveTab('analyzer');
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded border border-border-subtle bg-bg-primary hover:border-accent-orange text-left cursor-pointer"
                    >
                      <span className="font-code text-xs text-fg-primary truncate">
                        {chainText}
                      </span>
                      <span className="font-code text-[11px] text-accent-purple shrink-0 ml-2">
                        [{item.detectedKey}]
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Нижние блоки быстрого доступа: "Мои песни" и "Любимые аккорды" */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="p-4 rounded border border-border-subtle bg-bg-secondary space-y-2.5">
          <h3 className="font-code text-xs font-bold text-accent-cyan">
            {t('viewer_my_songs')} ({localSheets.length})
          </h3>
          {localSheets.length === 0 ? (
            <p className="font-code text-xs text-fg-muted py-4 text-center">
              {locale === 'ru' ? 'Сохранённых песен пока нет' : 'No saved songs yet'}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto">
              {[...localSheets]
                .sort((a, b) => {
                  if (a.isStarred !== b.isStarred) return a.isStarred ? -1 : 1;
                  return (b.lastOpenedAt ?? b.updatedAt) - (a.lastOpenedAt ?? a.updatedAt);
                })
                .map((sh) => (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() => {
                      markSheetOpened(sh.id);
                      setActiveTab('viewer');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded border border-border-subtle bg-bg-primary hover:border-accent-cyan text-left font-code text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2 truncate text-fg-primary">
                      {sh.isStarred && (
                        <Star
                          className="w-3.5 h-3.5 text-accent-yellow shrink-0"
                          fill="currentColor"
                        />
                      )}
                      <span className="truncate">{sh.title}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-fg-muted shrink-0 ml-2" />
                  </button>
                ))}
            </div>
          )}
        </section>

        <section className="p-4 rounded border border-border-subtle bg-bg-secondary space-y-2.5">
          <h3 className="font-code text-xs font-bold text-accent-pink">
            {t('chords_favorites_title')} ({favorites.length})
          </h3>
          {favorites.length === 0 ? (
            <p className="font-code text-xs text-fg-muted py-4 text-center">
              {t('chords_favorites_empty')}
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-60 overflow-y-auto">
              {favorites.map((fav) => {
                const pressed = fav.frets.filter((f) => f > 0);
                const maxF = pressed.length > 0 ? Math.max(...pressed) : 0;
                const minF = pressed.length > 0 ? Math.min(...pressed) : 0;
                const voicing: ChordVoicing = {
                  frets: fav.frets,
                  fingers: Array.of(0, 0, 0, 0) as unknown as readonly [
                    number,
                    number,
                    number,
                    number,
                  ],
                  baseFret: maxF <= 4 ? 1 : minF,
                  barreFret: null,
                  barreFromString: null,
                  barreToString: null,
                  score: 90,
                };
                const stringsForFav =
                  fav.tuningId === 'custom' ? customStrings : getStandardTunings()[fav.tuningId];

                return (
                  <ChordDiagramSvg
                    key={fav.id}
                    symbol={fav.symbol}
                    voicing={voicing}
                    tuningStrings={stringsForFav}
                    overrideTuningId={fav.tuningId}
                    leftHanded={leftHanded}
                    ultraCompact
                    showLike
                  />
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
