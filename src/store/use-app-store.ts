import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SupportedLocale } from '../i18n';
import type {
  AiMidiGenerationItem,
  CustomPickPatternItem,
  CustomStrumPatternItem,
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
  leftHanded: boolean;
  bpm: number;
  uiFontScale: number;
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
  customStrums: CustomStrumPatternItem[];
  customPicks: CustomPickPatternItem[];
  progressionInput: string;
  lastAnalysis: ProgressionAnalysisResult | null;
  history: ProgressionAnalysisResult[];
  localSheets: LocalSheetItem[];
  activeSheetId: string | null;
  favorites: FavoriteChordItem[];
  favoriteProgressions: FavoriteProgressionItem[];
  selectedChordRoot: string;
  selectedChordType: string;
  aiGenerations: AiMidiGenerationItem[];

  setUiFontScale: (val: number) => void;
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
  addCustomStrum: (item: CustomStrumPatternItem) => void;
  removeCustomStrum: (id: string) => void;
  addCustomPick: (item: CustomPickPatternItem) => void;
  removeCustomPick: (id: string) => void;
  setHasHydrated: (hydrated: boolean) => void;
  setActiveTab: (tab: ModuleTab) => void;
  setTheme: (theme: ThemeMode) => void;
  setLocale: (locale: SupportedLocale) => void;
  setTuningId: (tuningId: TuningId) => void;
  setCustomStrings: (strings: readonly [string, string, string, string]) => void;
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
  restoreFromBackup: (data: Record<string, unknown>) => void;
  getActiveStrings: () => readonly [string, string, string, string];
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
        typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('ru')
          ? 'ru'
          : 'en',
      tuningId: 'high-g',
      customStrings: Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [
        string,
        string,
        string,
        string,
      ],
      leftHanded: false,
      bpm: 110,
      uiFontScale: 100,
      noiseThreshold: 4,
      trainerStats: [],
      jamMetronomeSound: true,
      jamMetronomeVisual: true,
      viewerMetronomeSound: true,
      viewerMetronomeVisual: true,
      dismissedOfflineHint: false,
      dismissedPwaHint: false,
      dismissedAiPpTip: false,
      dismissedAiPreviewHint: false,
      customStrums: [],
      customPicks: [],
      progressionInput: 'F A# C7 Dm',
      lastAnalysis: null,
      history: [],
      localSheets: [],
      activeSheetId: null,
      favorites: [],
      favoriteProgressions: [],
      selectedChordRoot: 'C',
      selectedChordType: 'maj',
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
      setActiveTab: (activeTab) => set({ activeTab }),
      setTheme: (theme) => {
        applyThemeToDom(theme);
        set({ theme });
      },
      setLocale: (locale) => set({ locale }),
      setTuningId: (tuningId) => set({ tuningId }),
      setCustomStrings: (customStrings) => set({ customStrings, tuningId: 'custom' }),
      setLeftHanded: (leftHanded) => set({ leftHanded }),
      setBpm: (bpm) => set({ bpm: Math.min(240, Math.max(40, Math.round(bpm))) }),
      setUiFontScale: (val) => {
        const clamped = Math.min(125, Math.max(85, Math.round(val)));
        applyUiFontScale(clamped);
        set({ uiFontScale: clamped });
      },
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
      setProgressionInput: (progressionInput) => set({ progressionInput }),

      saveAnalysisResult: (result) =>
        set((state) => {
          const signature = result.chords.map((c) => c.normalizedSymbol).join(' ');
          const deduped = state.history.filter(
            (item) => item.chords.map((c) => c.normalizedSymbol).join(' ') !== signature,
          );
          return {
            lastAnalysis: result,
            history: Array.of(result, ...deduped.slice(0, 19)),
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
          const existingTitles = new Set(state.localSheets.map((s) => s.title));
          const uniqueNew = sheets.filter((s) => !existingTitles.has(s.title));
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

      restoreFromBackup: (data) =>
        set((state) => {
          const nextTheme =
            data.theme === 'light' || data.theme === 'dark' ? data.theme : state.theme;
          applyThemeToDom(nextTheme);
          return { ...state, ...data, theme: nextTheme };
        }),

      getActiveStrings: () => {
        const state = get();
        if (state.tuningId === 'custom') return state.customStrings;
        return getStandardTunings()[state.tuningId];
      },
    }),
    {
      name: 'ukechords-workspace-v1',
      storage: createJSONStorage(() => indexedDbStateStorage),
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
