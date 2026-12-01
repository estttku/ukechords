import { Note } from '@tonaljs/tonal';
import { ChevronDown, ChevronUp, Volume2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { getNoteMidiCached, midiToFrequency } from '../theory/fretboard-math';

/**
 * Отображает панель ручной настройки 4 струн при выборе пользовательского строя.
 */
export function CustomTuningBar(): ReactNode {
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const setCustomStrings = useAppStore((s) => s.setCustomStrings);
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  if (tuningId !== 'custom') {
    return null;
  }

  /**
   * Сдвигает высоту выбранной струны на ±1 полутон в пределах рабочего диапазона укулеле (C3..E5).
   */
  const shiftString = (stringIndex: number, delta: number): void => {
    const currentNote = customStrings[stringIndex] ?? 'C4';
    const currentMidi = getNoteMidiCached(currentNote);
    const nextMidi = Math.max(48, Math.min(76, currentMidi + delta));
    const nextNote = Note.fromMidiSharps(nextMidi);

    const updated = Array.from(customStrings);
    updated[stringIndex] = nextNote;
    setCustomStrings(updated as unknown as readonly [string, string, string, string]);
    void ukuleleSynth.playFrequency(midiToFrequency(nextMidi), 0, 0.3);
  };

  return (
    <div className="no-print border-b border-border-subtle bg-bg-tertiary/70 px-3 sm:px-6 py-2">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 font-code text-xs">
        <span className="text-accent-orange font-semibold">{t('custom_tuning_title')}:</span>

        <div className="flex flex-wrap items-center gap-2">
          {customStrings.map((note, idx) => (
            <div
              key={`custom-str-${idx}`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border-subtle bg-bg-secondary"
            >
              <span className="text-[10px] text-fg-muted">#{4 - idx}</span>
              <button
                type="button"
                onClick={() => shiftString(idx, -1)}
                title="-1 полутон"
                className="p-0.5 text-fg-secondary hover:text-accent-cyan cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  void ukuleleSynth.playFrequency(midiToFrequency(getNoteMidiCached(note)), 0, 0.3)
                }
                title="Прослушать струну"
                className="inline-flex items-center gap-1 px-1 font-bold text-accent-cyan cursor-pointer"
              >
                <span>{note}</span>
                <Volume2 className="w-3 h-3 text-accent-green" />
              </button>
              <button
                type="button"
                onClick={() => shiftString(idx, 1)}
                title="+1 полутон"
                className="p-0.5 text-fg-secondary hover:text-accent-cyan cursor-pointer"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
