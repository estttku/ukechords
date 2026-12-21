import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SupportedLocale } from '../i18n';
import { normalizeChordProTagsSyntax } from '../theory/chordpro-tags';
import type {
  AiMidiGenerationItem,
  AnalysisHistoryItem,
  CustomDegreeProgressionItem,
  CustomPickPatternItem,
  CustomScaleItem,
  CustomStrumPatternItem,
  CustomTuningItem,
  FavoriteChordItem,
  FavoriteProgressionItem,
  LocalSheetItem,
  ModuleTab,
  ProgressionAnalysisResult,
  TrainerStatPoint,
  TuningId,
} from '../types/music';
import { getStandardTunings } from '../utils/preset-toml';
import { indexedDbStateStorage } from './idb-storage';

export type ThemeMode = 'dark' | 'light';

export interface AppState {
  hasHydrated: boolean;
  activeTab: ModuleTab;
  theme: ThemeMode;
  locale: SupportedLocale;
  tuningId: TuningId;
  customStrings: readonly [string, string, string, string];
  customTunings: CustomTuningItem[];
  editingCustomTuningId: string | null;
  jamPlayMode: 'strum' | 'pick';
  jamPatternId: string;
  jamPickPatternId: string;
  recentSheetIds: string[];
  leftHanded: boolean;
  bpm: number;
  uiFontScale: number;
  viewerLyricFontSize: number;
  viewerScrollSpeed: number;
  viewerHighContrast: boolean;
  viewerUppercaseLyrics: boolean;
  viewerAuthorZebraLines: boolean;
  viewerPartyZebraLines: boolean;
  viewerAuthorBarGrid: boolean;
  viewerPartyBarGrid: boolean;
  viewerAuthorVerseBlocks: boolean;
  viewerPartyVerseBlocks: boolean;
  noiseThreshold: number;
  trainerStats: TrainerStatPoint[];
  jamMetronomeSound: boolean;
  jamMetronomeVisual: boolean;
  viewerMetronomeSound: boolean;
  viewerMetronomeVisual: boolean;
  dismissedOfflineHint: boolean;
  dismissedPwaHint: boolean;
  dismissedAiPpTip: boolean;
  dismissedAiPreviewHint: boolean;
  collapsedAnalyzerGuide: boolean;
  collapsedChordsGuide: boolean;
  collapsedScalesGuide: boolean;
  collapsedKeysGuide: boolean;
  dismissedTipOfTheDay: boolean;
  seenChangelogVersion: string;
  customStrums: CustomStrumPatternItem[];
  customPicks: CustomPickPatternItem[];
  customDegreeProgressions: CustomDegreeProgressionItem[];
  customScales: CustomScaleItem[];
  progressionInput: string;
  lastAnalysis: ProgressionAnalysisResult | null;
  history: AnalysisHistoryItem[];
  localSheets: LocalSheetItem[];
  activeSheetId: string | null;
  favorites: FavoriteChordItem[];
  favoriteProgressions: FavoriteProgressionItem[];
  selectedChordRoot: string;
  selectedChordType: string;
  selectedScaleRoot: string;
  selectedScaleName: string;
  selectedKeyTonic: string;
  selectedKeyMode: 'major' | 'minor';
  selectedMajorCadenceId: string;
  selectedMinorCadenceId: string;
  chartCustomVoicings: Record<string, string>;
  aiGenerations: AiMidiGenerationItem[];

  setUiFontScale: (val: number) => void;
  setViewerLyricFontSize: (val: number) => void;
  setViewerScrollSpeed: (val: number) => void;
  setViewerHighContrast: (val: boolean) => void;
  setViewerUppercaseLyrics: (val: boolean) => void;
  setViewerAuthorZebraLines: (val: boolean) => void;
  setViewerPartyZebraLines: (val: boolean) => void;
  setViewerAuthorBarGrid: (val: boolean) => void;
  setViewerPartyBarGrid: (val: boolean) => void;
  setViewerAuthorVerseBlocks: (val: boolean) => void;
  setViewerPartyVerseBlocks: (val: boolean) => void;
  addAiGeneration: (item: AiMidiGenerationItem) => void;
  deleteAiGeneration: (id: string) => void;
  clearAiGenerations: () => void;
  addTrainerStat: (item: TrainerStatPoint) => void;
  clearTrainerStats: () => void;
  setNoiseThreshold: (val: number) => void;
  setJamMetronomeSound: (val: boolean) => void;
  setJamMetronomeVisual: (val: boolean) => void;
  setViewerMetronomeSound: (val: boolean) => void;
  setViewerMetronomeVisual: (val: boolean) => void;
  dismissOfflineHint: () => void;
  dismissPwaHint: () => void;
  dismissAiPpTip: () => void;
  dismissAiPreviewHint: () => void;
  toggleAnalyzerGuide: () => void;
  toggleChordsGuide: () => void;
  toggleScalesGuide: () => void;
  toggleKeysGuide: () => void;
  setDismissedTipOfTheDay: (val: boolean) => void;
  setSeenChangelogVersion: (ver: string) => void;
  addCustomStrum: (item: CustomStrumPatternItem) => void;
  removeCustomStrum: (id: string) => void;
  addCustomPick: (item: CustomPickPatternItem) => void;
  removeCustomPick: (id: string) => void;
  addCustomDegreeProgression: (item: CustomDegreeProgressionItem) => void;
  removeCustomDegreeProgression: (id: string) => void;
  addCustomScale: (item: CustomScaleItem) => void;
  removeCustomScale: (id: string) => void;
  setHasHydrated: (hydrated: boolean) => void;
  setActiveTab: (tab: ModuleTab) => void;
  setTheme: (theme: ThemeMode) => void;
  setLocale: (locale: SupportedLocale) => void;
  setTuningId: (tuningId: TuningId) => void;
  setCustomStrings: (strings: readonly [string, string, string, string]) => void;
  setEditingCustomTuningId: (id: string | null) => void;
  addCustomTuning: (item: CustomTuningItem) => void;
  updateCustomTuning: (item: CustomTuningItem) => void;
  removeCustomTuning: (id: string) => void;
  setJamRhythmSelection: (params: {
    playMode?: 'strum' | 'pick';
    patternId?: string;
    pickPatternId?: string;
  }) => void;
  setLeftHanded: (leftHanded: boolean) => void;
  setBpm: (bpm: number) => void;
  setProgressionInput: (input: string) => void;
  saveAnalysisResult: (result: ProgressionAnalysisResult) => void;
  upsertLocalSheet: (sheet: LocalSheetItem) => void;
  importLocalSheetsBatch: (sheets: LocalSheetItem[]) => void;
  deleteLocalSheet: (id: string) => void;
  toggleStarSheet: (id: string) => void;
  markSheetOpened: (id: string) => void;
  setActiveSheetId: (id: string | null) => void;
  toggleFavoriteChord: (item: FavoriteChordItem) => void;
  addFavoriteProgression: (item: FavoriteProgressionItem) => void;
  removeFavoriteProgression: (id: string) => void;
  renameFavoriteProgression: (id: string, newTitle: string) => void;
  setSelectedChord: (root: string, type: string) => void;
  setSelectedScale: (root: string, scaleName: string) => void;
  setSelectedKeyTonic: (tonic: string) => void;
  setSelectedKeyMode: (mode: 'major' | 'minor') => void;
  setSelectedMajorCadenceId: (id: string) => void;
  setSelectedMinorCadenceId: (id: string) => void;
  setChartCustomVoicing: (key: string, fretsKey: string) => void;
  restoreFromBackup: (data: Record<string, unknown>) => void;
  getActiveStrings: () => readonly [string, string, string, string];
}

function clampFiniteNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Проверяет типы и границы настроек чтения в «Партитурах» и масштаба интерфейса.
 */
function sanitizePersistedSettings(
  incoming: Record<string, unknown>,
  fallback: Pick<
    AppState,
    | 'uiFontScale'
    | 'viewerLyricFontSize'
    | 'viewerScrollSpeed'
    | 'viewerHighContrast'
    | 'viewerUppercaseLyrics'
    | 'viewerAuthorZebraLines'
    | 'viewerPartyZebraLines'
    | 'viewerAuthorBarGrid'
    | 'viewerPartyBarGrid'
    | 'viewerAuthorVerseBlocks'
    | 'viewerPartyVerseBlocks'
  >,
): Pick<
  AppState,
  | 'uiFontScale'
  | 'viewerLyricFontSize'
  | 'viewerScrollSpeed'
  | 'viewerHighContrast'
  | 'viewerUppercaseLyrics'
  | 'viewerAuthorZebraLines'
  | 'viewerPartyZebraLines'
  | 'viewerAuthorBarGrid'
  | 'viewerPartyBarGrid'
  | 'viewerAuthorVerseBlocks'
  | 'viewerPartyVerseBlocks'
> {
  return {
    uiFontScale: clampFiniteNumber(incoming.uiFontScale, 85, 125, fallback.uiFontScale),
    viewerLyricFontSize: clampFiniteNumber(
      incoming.viewerLyricFontSize,
      12,
      26,
      fallback.viewerLyricFontSize,
    ),
    viewerScrollSpeed: clampFiniteNumber(
      incoming.viewerScrollSpeed,
      1,
      10,
      fallback.viewerScrollSpeed,
    ),
    viewerHighContrast:
      typeof incoming.viewerHighContrast === 'boolean'
        ? incoming.viewerHighContrast
        : fallback.viewerHighContrast,
    viewerUppercaseLyrics:
      typeof incoming.viewerUppercaseLyrics === 'boolean'
        ? incoming.viewerUppercaseLyrics
        : fallback.viewerUppercaseLyrics,
    viewerAuthorZebraLines:
      typeof incoming.viewerAuthorZebraLines === 'boolean'
        ? incoming.viewerAuthorZebraLines
        : fallback.viewerAuthorZebraLines,
    viewerPartyZebraLines:
      typeof incoming.viewerPartyZebraLines === 'boolean'
        ? incoming.viewerPartyZebraLines
        : fallback.viewerPartyZebraLines,
    viewerAuthorBarGrid:
      typeof incoming.viewerAuthorBarGrid === 'boolean'
        ? incoming.viewerAuthorBarGrid
        : fallback.viewerAuthorBarGrid,
    viewerPartyBarGrid:
      typeof incoming.viewerPartyBarGrid === 'boolean'
        ? incoming.viewerPartyBarGrid
        : fallback.viewerPartyBarGrid,
    viewerAuthorVerseBlocks:
      typeof incoming.viewerAuthorVerseBlocks === 'boolean'
        ? incoming.viewerAuthorVerseBlocks
        : fallback.viewerAuthorVerseBlocks,
    viewerPartyVerseBlocks:
      typeof incoming.viewerPartyVerseBlocks === 'boolean'
        ? incoming.viewerPartyVerseBlocks
        : fallback.viewerPartyVerseBlocks,
  };
}

/**
 * Приводит старый (полный) и новый формат элемента history к компактному виду.
 */
function normalizeHistoryItems(raw: unknown): AnalysisHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  const result: AnalysisHistoryItem[] = [];
  const seen = new Set<string>();

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;

    let progression = '';
    if (typeof obj.progression === 'string') {
      progression = obj.progression.trim();
    } else if (Array.isArray(obj.chords)) {
      progression = obj.chords
        .map((c) =>
          c &&
          typeof c === 'object' &&
          typeof (c as Record<string, unknown>).normalizedSymbol === 'string'
            ? String((c as Record<string, unknown>).normalizedSymbol)
            : '',
        )
        .filter(Boolean)
        .join(' ');
    }

    if (!progression || seen.has(progression)) continue;
    seen.add(progression);

    result.push({
      progression,
      detectedKey: typeof obj.detectedKey === 'string' ? obj.detectedKey : '',
      timestamp: typeof obj.timestamp === 'number' ? obj.timestamp : Date.now(),
    });
  }

  return result.slice(0, 20);
}

/**
 * Применяет выбранную тему к корневому HTML-элементу и кэширует её для быстрого старта.
 */
function applyUiFontScale(scalePercent: number): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--ui-font-mult', String(scalePercent / 100));
}

function applyThemeToDom(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('dark', 'light');
  root.classList.add(theme);
  try {
    localStorage.setItem('ukechords-theme-boot', theme);
  } catch {
    // Игнорируем ошибку в приватном режиме браузера
  }
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      hasHydrated: false,
      activeTab: 'dashboard',
      theme: 'dark',
      locale:
        typeof navigator !== 'undefined' &&
        typeof navigator.language === 'string' &&
        navigator.language.toLowerCase().startsWith('ru')
          ? 'ru'
          : 'en',
      tuningId: 'high-g',
      customStrings: Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [
        string,
        string,
        string,
        string,
      ],
      customTunings: [],
      editingCustomTuningId: null,
      jamPlayMode: 'strum',
      jamPatternId: 'island',
      jamPickPatternId: 'pick-forward',
      recentSheetIds: [],
      leftHanded: false,
      bpm: 110,
      uiFontScale: 100,
      viewerLyricFontSize: 14,
      viewerScrollSpeed: 3,
      viewerHighContrast: false,
      viewerUppercaseLyrics: false,
      viewerAuthorZebraLines: false,
      viewerPartyZebraLines: true,
      viewerAuthorBarGrid: false,
      viewerPartyBarGrid: false,
      viewerAuthorVerseBlocks: false,
      viewerPartyVerseBlocks: false,
      noiseThreshold: 5,
      trainerStats: [],
      jamMetronomeSound: true,
      jamMetronomeVisual: true,
      viewerMetronomeSound: true,
      viewerMetronomeVisual: true,
      dismissedOfflineHint: false,
      dismissedPwaHint: false,
      dismissedAiPpTip: false,
      dismissedAiPreviewHint: false,
      collapsedAnalyzerGuide: true,
      collapsedChordsGuide: true,
      collapsedScalesGuide: true,
      collapsedKeysGuide: true,
      dismissedTipOfTheDay: false,
      seenChangelogVersion: '',
      customStrums: [],
      customPicks: [],
      customDegreeProgressions: [],
      customScales: [],
      progressionInput: 'F A# C7 Dm',
      lastAnalysis: null,
      history: [],
      localSheets: [],
      activeSheetId: null,
      favorites: [],
      favoriteProgressions: [],
      selectedChordRoot: 'C',
      selectedChordType: 'maj',
      selectedScaleRoot: 'C',
      selectedScaleName: 'major',
      selectedKeyTonic: 'C',
      selectedKeyMode: 'major',
      selectedMajorCadenceId: 'pop',
      selectedMinorCadenceId: 'andalusian',
      chartCustomVoicings: {},
      aiGenerations: [],

      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),
      addAiGeneration: (item) =>
        set((state) => ({
          aiGenerations: Array.of(item, ...state.aiGenerations.slice(0, 29)),
        })),
      deleteAiGeneration: (id) =>
        set((state) => ({
          aiGenerations: state.aiGenerations.filter((g) => g.id !== id),
        })),
      clearAiGenerations: () => set({ aiGenerations: [] }),
      setActiveTab: (activeTab) => {
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
        set({ activeTab });
      },
      setTheme: (theme) => {
        applyThemeToDom(theme);
        set({ theme });
      },
      setLocale: (locale) => set({ locale }),
      setTuningId: (tuningId) => set({ tuningId }),
      setCustomStrings: (customStrings) => set({ customStrings }),
      setEditingCustomTuningId: (editingCustomTuningId) => set({ editingCustomTuningId }),
      addCustomTuning: (item) =>
        set((state) => ({
          customTunings: Array.of(item, ...state.customTunings.filter((t) => t.name !== item.name)),
          tuningId: `custom:${item.id}`,
        })),
      updateCustomTuning: (item) =>
        set((state) => ({
          customTunings: state.customTunings.map((t) => (t.id === item.id ? item : t)),
          tuningId: `custom:${item.id}`,
        })),
      removeCustomTuning: (id) =>
        set((state) => ({
          customTunings: state.customTunings.filter((t) => t.id !== id),
          tuningId: state.tuningId === `custom:${id}` ? 'high-g' : state.tuningId,
        })),
      setJamRhythmSelection: (params) =>
        set((state) => ({
          jamPlayMode: params.playMode ?? state.jamPlayMode,
          jamPatternId: params.patternId ?? state.jamPatternId,
          jamPickPatternId: params.pickPatternId ?? state.jamPickPatternId,
        })),
      setLeftHanded: (leftHanded) => set({ leftHanded }),
      setBpm: (bpm) => set({ bpm: Math.min(240, Math.max(40, Math.round(bpm))) }),
      setUiFontScale: (val) => {
        const clamped = Math.min(125, Math.max(85, Math.round(val)));
        applyUiFontScale(clamped);
        set({ uiFontScale: clamped });
      },
      setViewerLyricFontSize: (val) =>
        set({ viewerLyricFontSize: Math.min(26, Math.max(12, Math.round(val))) }),
      setViewerScrollSpeed: (val) =>
        set({ viewerScrollSpeed: Math.min(10, Math.max(1, Math.round(val))) }),
      setViewerHighContrast: (viewerHighContrast) => set({ viewerHighContrast }),
      setViewerUppercaseLyrics: (viewerUppercaseLyrics) => set({ viewerUppercaseLyrics }),
      setViewerAuthorZebraLines: (viewerAuthorZebraLines) => set({ viewerAuthorZebraLines }),
      setViewerPartyZebraLines: (viewerPartyZebraLines) => set({ viewerPartyZebraLines }),
      setViewerAuthorBarGrid: (viewerAuthorBarGrid) => set({ viewerAuthorBarGrid }),
      setViewerPartyBarGrid: (viewerPartyBarGrid) => set({ viewerPartyBarGrid }),
      setViewerAuthorVerseBlocks: (viewerAuthorVerseBlocks) => set({ viewerAuthorVerseBlocks }),
      setViewerPartyVerseBlocks: (viewerPartyVerseBlocks) => set({ viewerPartyVerseBlocks }),
      addTrainerStat: (item) =>
        set((state) => ({
          trainerStats: Array.of(...state.trainerStats.slice(-49), item),
        })),
      clearTrainerStats: () => set({ trainerStats: [] }),
      setNoiseThreshold: (noiseThreshold) =>
        set({ noiseThreshold: Math.min(10, Math.max(1, Math.round(noiseThreshold))) }),
      setJamMetronomeSound: (jamMetronomeSound) => set({ jamMetronomeSound }),
      setJamMetronomeVisual: (jamMetronomeVisual) => set({ jamMetronomeVisual }),
      setViewerMetronomeSound: (viewerMetronomeSound) => set({ viewerMetronomeSound }),
      setViewerMetronomeVisual: (viewerMetronomeVisual) => set({ viewerMetronomeVisual }),
      dismissOfflineHint: () => set({ dismissedOfflineHint: true }),
      dismissPwaHint: () => set({ dismissedPwaHint: true }),
      dismissAiPpTip: () => set({ dismissedAiPpTip: true }),
      dismissAiPreviewHint: () => set({ dismissedAiPreviewHint: true }),
      toggleAnalyzerGuide: () =>
        set((s) => ({ collapsedAnalyzerGuide: !s.collapsedAnalyzerGuide })),
      toggleChordsGuide: () => set((s) => ({ collapsedChordsGuide: !s.collapsedChordsGuide })),
      toggleScalesGuide: () => set((s) => ({ collapsedScalesGuide: !s.collapsedScalesGuide })),
      toggleKeysGuide: () => set((s) => ({ collapsedKeysGuide: !s.collapsedKeysGuide })),
      setDismissedTipOfTheDay: (dismissedTipOfTheDay) => set({ dismissedTipOfTheDay }),
      setSeenChangelogVersion: (seenChangelogVersion) => set({ seenChangelogVersion }),
      addCustomStrum: (item) =>
        set((state) => ({
          customStrums: Array.of(item, ...state.customStrums.filter((s) => s.name !== item.name)),
        })),
      removeCustomStrum: (id) =>
        set((state) => ({ customStrums: state.customStrums.filter((s) => s.id !== id) })),
      addCustomPick: (item) =>
        set((state) => ({
          customPicks: Array.of(item, ...state.customPicks.filter((p) => p.name !== item.name)),
        })),
      removeCustomPick: (id) =>
        set((state) => ({ customPicks: state.customPicks.filter((p) => p.id !== id) })),
      addCustomDegreeProgression: (item) =>
        set((state) => ({
          customDegreeProgressions: Array.of(
            item,
            ...state.customDegreeProgressions.filter((p) => p.name !== item.name),
          ),
        })),
      removeCustomDegreeProgression: (id) =>
        set((state) => ({
          customDegreeProgressions: state.customDegreeProgressions.filter((p) => p.id !== id),
        })),
      addCustomScale: (item) =>
        set((state) => ({
          customScales: Array.of(item, ...state.customScales.filter((s) => s.name !== item.name)),
        })),
      removeCustomScale: (id) =>
        set((state) => ({
          customScales: state.customScales.filter((s) => s.id !== id),
        })),
      setProgressionInput: (progressionInput) => set({ progressionInput }),

      saveAnalysisResult: (result) =>
        set((state) => {
          const progression = result.chords
            .map((c) => c.normalizedSymbol)
            .join(' ')
            .trim();
          if (!progression) {
            return { lastAnalysis: result };
          }
          const entry: AnalysisHistoryItem = {
            progression,
            detectedKey: result.detectedKey,
            timestamp: result.timestamp,
          };
          const deduped = state.history.filter((item) => item.progression !== progression);
          return {
            lastAnalysis: result,
            history: Array.of(entry, ...deduped.slice(0, 19)),
          };
        }),

      upsertLocalSheet: (sheet) =>
        set((state) => {
          const filtered = state.localSheets.filter((s) => s.id !== sheet.id);
          return {
            localSheets: Array.of(sheet, ...filtered),
            activeSheetId: sheet.id,
          };
        }),

      importLocalSheetsBatch: (sheets) =>
        set((state) => {
          const normalizedIncoming = sheets.map((s) => ({
            ...s,
            content: normalizeChordProTagsSyntax(s.content),
          }));
          const existingSignatures = new Set(
            state.localSheets.map((s) => `${s.title.trim()}::${s.content.trim()}`),
          );
          const uniqueNew = normalizedIncoming.filter(
            (s) => !existingSignatures.has(`${s.title.trim()}::${s.content.trim()}`),
          );
          return {
            localSheets: Array.of(...uniqueNew, ...state.localSheets),
          };
        }),

      deleteLocalSheet: (id) =>
        set((state) => ({
          localSheets: state.localSheets.filter((s) => s.id !== id),
          activeSheetId: state.activeSheetId === id ? null : state.activeSheetId,
        })),

      toggleStarSheet: (id) =>
        set((state) => ({
          localSheets: state.localSheets.map((s) =>
            s.id === id ? { ...s, isStarred: !s.isStarred } : s,
          ),
        })),

      markSheetOpened: (id) =>
        set((state) => ({
          activeSheetId: id,
          recentSheetIds: Array.of(
            id,
            ...state.recentSheetIds.filter((existing) => existing !== id),
          ).slice(0, 20),
          localSheets: state.localSheets.map((s) =>
            s.id === id ? { ...s, lastOpenedAt: Date.now() } : s,
          ),
        })),

      setActiveSheetId: (activeSheetId) => set({ activeSheetId }),

      toggleFavoriteChord: (item) =>
        set((state) => {
          const exists = state.favorites.some((f) => f.id === item.id);
          return {
            favorites: exists
              ? state.favorites.filter((f) => f.id !== item.id)
              : Array.of(item, ...state.favorites),
          };
        }),

      addFavoriteProgression: (item) =>
        set((state) => ({
          favoriteProgressions: Array.of(
            item,
            ...state.favoriteProgressions.filter((p) => p.progression !== item.progression),
          ),
        })),

      removeFavoriteProgression: (id) =>
        set((state) => ({
          favoriteProgressions: state.favoriteProgressions.filter((p) => p.id !== id),
        })),

      renameFavoriteProgression: (id, newTitle) =>
        set((state) => ({
          favoriteProgressions: state.favoriteProgressions.map((p) =>
            p.id === id ? { ...p, title: newTitle.trim() || p.title } : p,
          ),
        })),

      setSelectedChord: (selectedChordRoot, selectedChordType) =>
        set({ selectedChordRoot, selectedChordType }),

      setSelectedScale: (selectedScaleRoot, selectedScaleName) =>
        set({ selectedScaleRoot, selectedScaleName }),

      setSelectedKeyTonic: (selectedKeyTonic) => set({ selectedKeyTonic }),

      setSelectedKeyMode: (selectedKeyMode) => set({ selectedKeyMode }),

      setSelectedMajorCadenceId: (selectedMajorCadenceId) => set({ selectedMajorCadenceId }),

      setSelectedMinorCadenceId: (selectedMinorCadenceId) => set({ selectedMinorCadenceId }),

      setChartCustomVoicing: (key, fretsKey) =>
        set((state) => ({
          chartCustomVoicings: { ...state.chartCustomVoicings, [key]: fretsKey },
        })),

      restoreFromBackup: (data) =>
        set((state) => {
          const nextTheme =
            data.theme === 'light' || data.theme === 'dark' ? data.theme : state.theme;
          const safeSettings = sanitizePersistedSettings(data, state);
          applyThemeToDom(nextTheme);
          applyUiFontScale(safeSettings.uiFontScale);
          const nextHistory =
            'history' in data ? normalizeHistoryItems(data.history) : state.history;
          const rawSheets = Array.isArray(data.localSheets)
            ? (data.localSheets as LocalSheetItem[])
            : state.localSheets;
          const nextSheets = rawSheets.map((s) => ({
            ...s,
            content: normalizeChordProTagsSyntax(s.content),
          }));
          return {
            ...state,
            ...data,
            ...safeSettings,
            theme: nextTheme,
            history: nextHistory,
            localSheets: nextSheets,
          };
        }),

      getActiveStrings: () => {
        const state = get();
        if (
          state.tuningId === 'high-g' ||
          state.tuningId === 'low-g' ||
          state.tuningId === 'baritone' ||
          state.tuningId === 'd-tuning'
        ) {
          return getStandardTunings()[state.tuningId];
        }
        if (state.tuningId.startsWith('custom:')) {
          const targetId = state.tuningId.slice(7);
          const found = state.customTunings.find((ct) => ct.id === targetId);
          if (found) return found.strings;
        }
        return state.customStrings;
      },
    }),
    {
      name: 'ukechords-workspace-v1',
      storage: createJSONStorage(() => indexedDbStateStorage),
      merge: (persistedState, currentState) => {
        const incoming = (
          persistedState && typeof persistedState === 'object' ? persistedState : {}
        ) as Record<string, unknown>;
        const safeSettings = sanitizePersistedSettings(incoming, currentState);
        const incomingSheets = Array.isArray(incoming.localSheets)
          ? (incoming.localSheets as LocalSheetItem[]).map((s) => ({
              ...s,
              content: normalizeChordProTagsSyntax(s.content),
            }))
          : currentState.localSheets;
        return {
          ...currentState,
          ...(incoming as Partial<AppState>),
          ...safeSettings,
          localSheets: incomingSheets,
          history:
            'history' in incoming ? normalizeHistoryItems(incoming.history) : currentState.history,
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyThemeToDom(state.theme);
          applyUiFontScale(state.uiFontScale ?? 100);
          state.setHasHydrated(true);
        }
        if (typeof window !== 'undefined') {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              document.documentElement.classList.remove('no-transitions');
            });
          });
        }
      },
    },
  ),
);
