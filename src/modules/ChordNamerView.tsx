import { HelpCircle, RotateCcw, Volume2 } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { LongFretboardSvg } from '../components/LongFretboardSvg';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { detectUkuleleChordsDetailed } from '../theory/chord-namer';
import { describeChordFullName } from '../theory/chord-substitutions';
import { resolveTuningStrings } from '../utils/preset-toml';

/**
 * Отображает интерактивный гриф для обратного распознавания аккорда по аппликатуре.
 */
export function ChordNamerView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const setSelectedChord = useAppStore((s) => s.setSelectedChord);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const tuningIdForStrings = useAppStore((s) => s.tuningId);
  const customStringsForStrings = useAppStore((s) => s.customStrings);
  const customTunings = useAppStore((s) => s.customTunings);
  const activeStrings = useMemo(
    () => resolveTuningStrings(tuningIdForStrings, customStringsForStrings, customTunings),
    [tuningIdForStrings, customStringsForStrings, customTunings],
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

  const [showVariantsHelp, setShowVariantsHelp] = useState(false);

  const detection = useMemo(
    () => detectUkuleleChordsDetailed(frets, activeStrings),
    [frets, activeStrings],
  );

  const openChordInLibrary = (symbol: string): void => {
    const clean = symbol.split('/').at(0) ?? symbol;
    const match = clean.match(/^([A-G][#b]?)(.*)$/);
    const root = match?.at(1) ?? 'C';
    const suffix = match?.at(2) || 'maj';
    setSelectedChord(root, suffix);
    setActiveTab('chords');
  };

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
      <section className="p-4 rounded border border-border-subtle bg-bg-secondary space-y-4">
        {detection.exactMatches.length === 0 && detection.ukuleleVariants.length === 0 ? (
          <div>
            <h3 className="font-code text-xs font-bold text-accent-cyan mb-3">
              {t('namer_matches')}
            </h3>
            <p className="font-code text-xs text-fg-muted">{t('namer_empty')}</p>
          </div>
        ) : (
          <>
            {detection.ukuleleVariants.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-code text-xs font-bold text-accent-green">
                    {t('namer_ukulele_variants')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowVariantsHelp(!showVariantsHelp)}
                    data-tip={t('namer_ukulele_variants_help')}
                    className="text-accent-cyan hover:text-accent-purple cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>
                </div>

                {showVariantsHelp && (
                  <p className="p-2.5 rounded border border-accent-green/30 bg-bg-primary font-code text-[11px] text-fg-secondary leading-relaxed">
                    {t('namer_ukulele_variants_help')}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  {detection.ukuleleVariants.map((variant, idx) => {
                    const detailText =
                      variant.omissionType === 're-entrant'
                        ? t('namer_reentrant_label')
                        : `${
                            variant.omissionType === 'no-root'
                              ? t('namer_no_root_label')
                              : variant.omissionType === 'no-fifth'
                                ? t('namer_no_fifth_label')
                                : t('namer_no_third_label')
                          } ${variant.omittedNote}`;

                    return (
                      <button
                        key={`${variant.symbol}-${variant.omissionType}`}
                        type="button"
                        data-tip={describeChordFullName(variant.symbol, locale)}
                        onClick={() => openChordInLibrary(variant.symbol)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border font-code text-xs cursor-pointer ${
                          idx === 0
                            ? 'border-accent-green bg-accent-green/15 text-accent-green'
                            : 'border-accent-purple/40 bg-accent-purple/10 hover:border-accent-purple'
                        }`}
                      >
                        <strong
                          className={`text-sm ${idx === 0 ? 'text-accent-green' : 'text-accent-orange'}`}
                        >
                          {variant.symbol}
                        </strong>
                        <span className={idx === 0 ? 'text-accent-green/90' : 'text-fg-secondary'}>
                          ({detailText})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {detection.exactMatches.length > 0 && (
              <div
                className={
                  detection.ukuleleVariants.length > 0
                    ? 'pt-3 border-t border-border-subtle/70'
                    : ''
                }
              >
                <h3 className="font-code text-xs font-bold text-accent-cyan mb-3">
                  {detection.ukuleleVariants.length > 0
                    ? t('namer_theoretical_matches')
                    : t('namer_matches')}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {detection.exactMatches.map((name, idx) => (
                    <button
                      key={name}
                      type="button"
                      data-tip={describeChordFullName(name, locale)}
                      onClick={() => openChordInLibrary(name)}
                      className={`px-3 py-1.5 rounded border font-code text-sm cursor-pointer ${
                        detection.ukuleleVariants.length === 0 && idx === 0
                          ? 'border-accent-green bg-accent-green/15 text-accent-green font-bold'
                          : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-cyan'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
