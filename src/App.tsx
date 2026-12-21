import { type ReactNode, useEffect } from 'react';
import { ukuleleSynth } from './audio/ukulele-synth';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { GlobalTooltipLayer } from './components/GlobalTooltipLayer';
import { Header } from './components/Header';
import { AnalyzerView } from './modules/AnalyzerView';
import { ChordNamerView } from './modules/ChordNamerView';
import { ChordProViewerView } from './modules/ChordProViewerView';
import { ChordsView } from './modules/ChordsView';
import { DashboardView } from './modules/DashboardView';
import { JamLooperView } from './modules/JamLooperView';
import { KeysView } from './modules/KeysView';
import { ScalesView } from './modules/ScalesView';
import { TrainerView } from './modules/TrainerView';
import { TunerView } from './modules/TunerView';
import { setupTabHashSync } from './store/tab-hash-sync';
import { useAppStore } from './store/use-app-store';
import { generateChordVoicings } from './theory/chord-generator';
import type { ModuleTab } from './types/music';
import { resolveTuningStrings } from './utils/preset-toml';

const TAB_SHORTCUTS: readonly ModuleTab[] = Array.of(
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
);

/**
 * Корневой компонент автономной веб-утилиты UkeChords.
 */
export function App(): ReactNode {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  useEffect(() => setupTabHashSync(), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space' && useAppStore.getState().activeTab === 'chords') {
        e.preventDefault();
        const st = useAppStore.getState();
        const strings = resolveTuningStrings(st.tuningId, st.customStrings, st.customTunings);
        const sym =
          st.selectedChordType === 'maj'
            ? st.selectedChordRoot
            : `${st.selectedChordRoot}${st.selectedChordType}`;
        const firstVoicing = generateChordVoicings(sym, strings, 10).at(0);
        if (firstVoicing) {
          void ukuleleSynth.playChordVoicing(firstVoicing.frets, strings, 'down', 0.025);
        }
        return;
      }

      if (!/^[0-9]$/.test(e.key)) return;
      const digit = e.key === '0' ? 9 : Number(e.key) - 1;
      const targetTab = TAB_SHORTCUTS.at(digit);
      if (targetTab) {
        setActiveTab(targetTab);
      }
    };
    const blurSelectSoon = (el: HTMLElement | null): void => {
      if (el && el.tagName === 'SELECT') {
        window.setTimeout(() => {
          el.blur();
        }, 0);
      }
    };

    const onSelectChange = (e: Event): void => {
      blurSelectSoon(e.target as HTMLElement | null);
    };

    const onGlobalPointerDown = (e: PointerEvent): void => {
      const active = document.activeElement as HTMLElement | null;
      if (active && active.tagName === 'SELECT' && e.target !== active) {
        blurSelectSoon(active);
      }
    };

    const onWindowBlur = (): void => {
      blurSelectSoon(document.activeElement as HTMLElement | null);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('change', onSelectChange, true);
    document.addEventListener('pointerdown', onGlobalPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('change', onSelectChange, true);
      document.removeEventListener('pointerdown', onGlobalPointerDown, true);
    };
  }, [setActiveTab]);

  /**
   * Возвращает активный экран утилиты в соответствии с выбранной вкладкой.
   */
  const renderActiveModule = (): ReactNode => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardView />;
      case 'analyzer':
        return <AnalyzerView />;
      case 'chords':
        return <ChordsView />;
      case 'namer':
        return <ChordNamerView />;
      case 'scales':
        return <ScalesView />;
      case 'keys':
        return <KeysView />;
      case 'tuner':
        return <TunerView />;
      case 'jam':
        return <JamLooperView />;
      case 'viewer':
        return <ChordProViewerView />;
      case 'trainer':
        return <TrainerView />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg-primary text-fg-primary">
      <Header />
      <CommandPaletteModal />
      <GlobalTooltipLayer />
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6">
        {renderActiveModule()}
      </main>
    </div>
  );
}

export default App;
