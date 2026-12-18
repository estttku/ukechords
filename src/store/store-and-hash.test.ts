import { describe, expect, test } from 'bun:test';
import { setupTabHashSync } from './tab-hash-sync';
import { useAppStore } from './use-app-store';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

describe(`[${INSTRUMENT_HASH_PREFIX}store] Состояние Zustand, валидация границ и хеш-навигация #ukulele-`, () => {
  test('Ограничивает допустимые диапазоны числовых настроек (BPM, масштаб шрифта, скорость автоскролла)', () => {
    const store = useAppStore.getState();

    store.setBpm(10);
    expect(useAppStore.getState().bpm).toBe(40);
    store.setBpm(500);
    expect(useAppStore.getState().bpm).toBe(240);
    store.setBpm(128);
    expect(useAppStore.getState().bpm).toBe(128);

    store.setUiFontScale(50);
    expect(useAppStore.getState().uiFontScale).toBe(85);
    store.setUiFontScale(200);
    expect(useAppStore.getState().uiFontScale).toBe(125);
    store.setUiFontScale(100);

    store.setViewerLyricFontSize(4);
    expect(useAppStore.getState().viewerLyricFontSize).toBe(12);
    store.setViewerLyricFontSize(60);
    expect(useAppStore.getState().viewerLyricFontSize).toBe(26);

    store.setViewerScrollSpeed(-5);
    expect(useAppStore.getState().viewerScrollSpeed).toBe(1);
    store.setViewerScrollSpeed(99);
    expect(useAppStore.getState().viewerScrollSpeed).toBe(10);

    store.setNoiseThreshold(0);
    expect(useAppStore.getState().noiseThreshold).toBe(1);
    store.setNoiseThreshold(25);
    expect(useAppStore.getState().noiseThreshold).toBe(10);
  });

  test('restoreFromBackup безопасно восстанавливает настройки, отбрасывая некорректные значения и дубли истории', () => {
    useAppStore.getState().restoreFromBackup({
      theme: 'light',
      uiFontScale: 999, // должно зажаться в 125
      viewerLyricFontSize: 18,
      history: Array.of(
        { progression: 'C G Am F', detectedKey: 'C major', timestamp: 1000 },
        { progression: 'C G Am F', detectedKey: 'C major', timestamp: 2000 }, // дубль
        { progression: 'Dm7 G7 Cmaj7', detectedKey: 'C major', timestamp: 3000 },
      ),
    });

    const state = useAppStore.getState();
    expect(state.theme).toBe('light');
    expect(state.uiFontScale).toBe(125);
    expect(state.viewerLyricFontSize).toBe(18);
    expect(state.history.length).toBe(2);
    expect(state.history.at(0)?.progression).toBe('C G Am F');
    expect(state.history.at(1)?.progression).toBe('Dm7 G7 Cmaj7');

    // Возвращаем тёмную тему и стандартный масштаб
    state.setTheme('dark');
    state.setUiFontScale(100);
  });

  test('setupTabHashSync синхронизирует activeTab с префиксом #ukulele- при наличии window', () => {
    const g = globalThis as unknown as {
      window?: {
        location: { hash: string };
        history: {
          pushState: (_s: unknown, _t: string, url?: string | URL | null) => void;
          replaceState: (_s: unknown, _t: string, url?: string | URL | null) => void;
        };
        addEventListener: (type: string, cb: () => void) => void;
        removeEventListener: (type: string, cb: () => void) => void;
        scrollTo: () => void;
      };
    };

    const listeners = new Map<string, Set<() => void>>();
    const mockWindow = {
      location: { hash: '#ukulele-chords' },
      history: {
        pushState: (_s: unknown, _t: string, url?: string | URL | null) => {
          if (typeof url === 'string') mockWindow.location.hash = url;
        },
        replaceState: (_s: unknown, _t: string, url?: string | URL | null) => {
          if (typeof url === 'string') mockWindow.location.hash = url;
        },
      },
      addEventListener: (type: string, cb: () => void) => {
        const set = listeners.get(type) ?? new Set<() => void>();
        set.add(cb);
        listeners.set(type, set);
      },
      removeEventListener: (type: string, cb: () => void) => {
        listeners.get(type)?.delete(cb);
      },
      scrollTo: () => {},
    };

    const prevWindow = g.window;
    g.window = mockWindow;

    try {
      const dispose = setupTabHashSync();
      // Начальный хеш #ukulele-chords должен переключить вкладку на 'chords'
      expect(useAppStore.getState().activeTab).toBe('chords');

      // Изменение вкладки в сторе должно обновить location.hash с префиксом #ukulele-
      useAppStore.getState().setActiveTab('scales');
      expect(mockWindow.location.hash).toBe('#ukulele-scales');

      // Внешнее изменение хеша (например, #ukulele-tuner) обновляет стор
      mockWindow.location.hash = '#ukulele-tuner';
      for (const fn of listeners.get('hashchange') ?? []) {
        fn();
      }
      expect(useAppStore.getState().activeTab).toBe('tuner');

      // Чужой хеш другого инструмента (#guitar-chords) игнорируется
      mockWindow.location.hash = '#guitar-chords';
      for (const fn of listeners.get('hashchange') ?? []) {
        fn();
      }
      expect(useAppStore.getState().activeTab).toBe('tuner');

      dispose();
    } finally {
      g.window = prevWindow;
      useAppStore.getState().setActiveTab('dashboard');
    }
  });
});
