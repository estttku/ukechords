import { type InstrumentId, parseInstrumentAndTabFromHash } from '../types/instrument';
import type { ModuleTab } from '../types/music';
import { useAppStore } from './use-app-store';

const ACTIVE_INSTRUMENT: InstrumentId = 'ukulele';
const HASH_PREFIX = `${ACTIVE_INSTRUMENT}-`;

const VALID_TABS = new Set<ModuleTab>(
  Array.of<ModuleTab>(
    'dashboard',
    'analyzer',
    'chords',
    'namer',
    'scales',
    'keys',
    'tuner',
    'jam',
    'viewer',
    'trainer',
  ),
);

/**
 * Извлекает идентификатор вкладки из URL-хеша для активного инструмента (#ukulele-).
 */
function parseTabFromHash(hash: string): ModuleTab | null {
  const parsed = parseInstrumentAndTabFromHash(hash);
  if (!parsed || parsed.instrumentId !== ACTIVE_INSTRUMENT) return null;

  return VALID_TABS.has(parsed.tabCandidate as ModuleTab)
    ? (parsed.tabCandidate as ModuleTab)
    : null;
}

/**
 * Записывает вкладку в location.hash с префиксом #ukulele-.
 */
function writeHash(tab: ModuleTab, mode: 'push' | 'replace'): void {
  const nextHash = `#${HASH_PREFIX}${tab}`;
  if (window.location.hash === nextHash) return;

  if (mode === 'push') {
    window.history.pushState(null, '', nextHash);
  } else {
    window.history.replaceState(null, '', nextHash);
  }
}

/**
 * Связывает activeTab в useAppStore с hash-частью URL для работы кнопок Назад/Вперёд.
 */
export function setupTabHashSync(): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const initialHashTab = parseTabFromHash(window.location.hash);
  let syncingFromBrowser = false;

  if (initialHashTab) {
    syncingFromBrowser = true;
    useAppStore.getState().setActiveTab(initialHashTab);
    syncingFromBrowser = false;
  } else if (useAppStore.getState().hasHydrated) {
    writeHash(useAppStore.getState().activeTab, 'replace');
  }

  const applyBrowserHash = (): void => {
    const hashTab = parseTabFromHash(window.location.hash);
    if (!hashTab) return;
    if (useAppStore.getState().activeTab === hashTab) return;

    syncingFromBrowser = true;
    useAppStore.getState().setActiveTab(hashTab);
    syncingFromBrowser = false;
  };

  const unsubscribeStore = useAppStore.subscribe((state, prevState) => {
    // Завершение гидратации из IndexedDB: URL-hash важнее сохранённой вкладки
    if (!prevState.hasHydrated && state.hasHydrated) {
      const currentHashTab = parseTabFromHash(window.location.hash);
      if (currentHashTab) {
        if (state.activeTab !== currentHashTab) {
          syncingFromBrowser = true;
          state.setActiveTab(currentHashTab);
          syncingFromBrowser = false;
        }
      } else {
        writeHash(state.activeTab, 'replace');
      }
      return;
    }

    if (syncingFromBrowser || state.activeTab === prevState.activeTab) {
      return;
    }

    writeHash(state.activeTab, state.hasHydrated ? 'push' : 'replace');
  });

  window.addEventListener('hashchange', applyBrowserHash);
  window.addEventListener('popstate', applyBrowserHash);

  return () => {
    unsubscribeStore();
    window.removeEventListener('hashchange', applyBrowserHash);
    window.removeEventListener('popstate', applyBrowserHash);
  };
}
