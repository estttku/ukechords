import { RotateCcw, Volume2 } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { LongFretboardSvg } from '../components/LongFretboardSvg';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { detectChordsFromFrets } from '../theory/chord-namer';
import { getStandardTunings } from '../utils/preset-toml';

/**
 * Отображает интерактивный гриф для обратного распознавания аккорда по аппликатуре.
 */
export function ChordNamerView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const tuningIdForStrings = useAppStore((s) => s.tuningId);
  const customStringsForStrings = useAppStore((s) => s.customStrings);
  const activeStrings = useMemo(
    () =>
      tuningIdForStrings === 'custom'
        ? customStringsForStrings
        : getStandardTunings()[tuningIdForStrings],
    [tuningIdForStrings, customStringsForStrings],
  );
  const { t } = createTranslator(locale);

  // По умолчанию все струны открыты (0)
  const [frets, setFrets] = useState<readonly [number, number, number, number]>(
    Array.of(0, 0, 0, 0) as unknown as readonly [number, number, number, number],
  );

  const handleToggleFret = (stringIndex: number, fret: number): void => {
    const next = Array.from(frets);
    const currentVal = next[stringIndex] ?? 0;
    // Повторный клик по тому же ладу возвращает струну в открытое состояние (0)
    next[stringIndex] = currentVal === fret && fret !== 0 ? 0 : fret;
    setFrets(next as unknown as readonly [number, number, number, number]);
  };

  const handleMuteToggle = (stringIndex: number): void => {
    const next = Array.from(frets);
    const currentVal = next[stringIndex] ?? 0;
    next[stringIndex] = currentVal === -1 ? 0 : -1;
    setFrets(next as unknown as readonly [number, number, number, number]);
  };

  const handleReset = (): void => {
    setFrets(Array.of(0, 0, 0, 0) as unknown as readonly [number, number, number, number]);
  };

  const matches = useMemo(
    () => detectChordsFromFrets(frets, activeStrings),
    [frets, activeStrings],
  );

  return (
    <div className="space-y-5">
      <section className="p-4 rounded border border-border-subtle bg-bg-secondary space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-code text-sm font-bold text-accent-purple">{t('namer_title')}</h2>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void ukuleleSynth.playChordVoicing(frets, activeStrings, 'down', 0.025)
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-accent-green/40 bg-accent-green/10 text-accent-green font-code text-xs hover:bg-accent-green/20 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t('chords_play')}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-subtle bg-bg-tertiary text-fg-primary font-code text-xs hover:border-accent-red cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('namer_clear')}</span>
            </button>
          </div>
        </div>

        {/* Переключатели глушения (X) и индикатор текущих ладов */}
        <div className="flex flex-wrap items-center gap-2">
          {activeStrings.map((strNote, idx) => {
            const val = frets[idx] ?? 0;
            return (
              <button
                key={`${strNote}-${idx}`}
                type="button"
                onClick={() => handleMuteToggle(idx)}
                className={`px-2.5 py-1 rounded border font-code text-xs cursor-pointer ${
                  val === -1
                    ? 'border-accent-red bg-accent-red/15 text-accent-red'
                    : 'border-border-subtle bg-bg-primary text-fg-primary'
                }`}
              >
                {strNote.replace(/\d+/, '')}: <strong>{val === -1 ? 'X' : val}</strong>
              </button>
            );
          })}
        </div>

        <LongFretboardSvg
          tuningStrings={activeStrings}
          fretCount={12}
          leftHanded={leftHanded}
          selectedFrets={frets}
          onToggleFret={handleToggleFret}
        />
      </section>

      {/* Найденные названия аккорда */}
      <section className="p-4 rounded border border-border-subtle bg-bg-secondary">
        <h3 className="font-code text-xs font-bold text-accent-cyan mb-3">{t('namer_matches')}</h3>
        {matches.length === 0 ? (
          <p className="font-code text-xs text-fg-muted">{t('namer_empty')}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {matches.map((name, idx) => (
              <span
                key={name}
                className={`px-3 py-1.5 rounded border font-code text-sm ${
                  idx === 0
                    ? 'border-accent-green bg-accent-green/15 text-accent-green font-bold'
                    : 'border-border-subtle bg-bg-primary text-fg-primary'
                }`}
              >
                {name}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
