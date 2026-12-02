import { Eye, EyeOff, Volume2, VolumeX } from 'lucide-react';
import type { ReactNode } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';

interface MetronomeControlProps {
  soundEnabled: boolean;
  visualEnabled: boolean;
  isPlaying: boolean;
  subBeatIndex: number;
  onToggleSound: () => void;
  onToggleVisual: () => void;
}

/**
 * Компактный блок управления звуковым и визуальным метрономом с 4 световыми индикаторами долей.
 */
export function MetronomeControl({
  soundEnabled,
  visualEnabled,
  isPlaying,
  subBeatIndex,
  onToggleSound,
  onToggleVisual,
}: MetronomeControlProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  const activeQuarterBeat = isPlaying ? Math.floor(subBeatIndex / 2) % 4 : -1;

  return (
    <div className="inline-flex items-center gap-1.5 bg-bg-primary border border-border-subtle rounded px-2 py-1 font-code text-xs">
      <span className="text-fg-muted hidden sm:inline">{t('jam_metronome')}:</span>

      <button
        type="button"
        onClick={onToggleSound}
        title={`${t('jam_metronome')} — ${t('metronome_sound')}`}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer ${
          soundEnabled
            ? 'border-accent-orange bg-accent-orange/15 text-accent-orange font-semibold'
            : 'border-border-subtle bg-bg-secondary text-fg-muted hover:text-fg-primary'
        }`}
      >
        {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
        <span className="text-[11px]">{t('metronome_sound')}</span>
      </button>

      <button
        type="button"
        onClick={onToggleVisual}
        title={`${t('jam_metronome')} — ${t('metronome_visual')}`}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer ${
          visualEnabled
            ? 'border-accent-cyan bg-accent-cyan/15 text-accent-cyan font-semibold'
            : 'border-border-subtle bg-bg-secondary text-fg-muted hover:text-fg-primary'
        }`}
      >
        {visualEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        <span className="text-[11px]">{t('metronome_visual')}</span>
      </button>

      {visualEnabled && (
        <div className="flex items-center gap-1 pl-1">
          {Array.of(0, 1, 2, 3).map((beatIdx) => {
            const isBeatActive = isPlaying && activeQuarterBeat === beatIdx;
            const isFirstBeat = beatIdx === 0;

            return (
              <span
                key={`metro-dot-${beatIdx}`}
                className={`w-2.5 h-2.5 rounded-full transition-transform duration-75 ${
                  isBeatActive
                    ? isFirstBeat
                      ? 'bg-accent-green scale-125 shadow-sm'
                      : 'bg-accent-orange scale-110'
                    : 'bg-border-strong/50'
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
