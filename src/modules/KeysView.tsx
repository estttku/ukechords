import { Key } from '@tonaljs/tonal';
import { ArrowRight, CircleDot, Play, Plus, Trash2, Volume2 } from 'lucide-react';
import { type ReactNode, useMemo, useRef, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { ChordDiagramSvg } from '../components/ChordDiagramSvg';
import { CircleOfFifthsSvg } from '../components/CircleOfFifthsSvg';
import { ModuleGuideBanner } from '../components/ModuleGuideBanner';
import { type DropdownOptionItem, SearchableDropdown } from '../components/SearchableDropdown';
import { VoicingBadgesLine } from '../components/VoicingBadgesLine';
import { ALL_DEGREE_CADENCES } from '../data/famous-progressions';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { generateChordVoicings } from '../theory/chord-generator';
import { buildProgressionFromDegrees } from '../theory/chord-substitutions';
import { resolveTuningStrings } from '../utils/preset-toml';

const KEY_TONICS = Array.of('C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db');

/**
 * Автоматически определяет лад пользовательской прогрессии по её римским ступеням.
 */
function inferModeFromNumerals(numerals: readonly string[]): 'major' | 'minor' {
  const first = (numerals.at(0) ?? '').split('/').at(0)?.trim() ?? '';
  const last = (numerals.at(-1) ?? '').split('/').at(0)?.trim() ?? '';

  if (/^i(?:$|m|7|6|9)/.test(first)) {
    return 'minor';
  }
  if (/^(?:ii7b5|iiø|iv(?:$|7|6))/.test(first)) {
    return 'minor';
  }

  const hasNaturalMinorDegrees = numerals.some((n) => {
    const base = n.split('/').at(0)?.trim() ?? '';
    return /^(?:bIII|bVI|bVII)(?:$|maj|m|7)/.test(base);
  });
  const endsOnMajorTonic = /^I(?:$|maj|6|9|add|sus)/.test(last);

  if (hasNaturalMinorDegrees && !endsOnMajorTonic) {
    return 'minor';
  }

  return 'major';
}

export function KeysView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const customTunings = useAppStore((s) => s.customTunings);
  const customDegreeProgressions = useAppStore((s) => s.customDegreeProgressions);
  const addCustomDegreeProgression = useAppStore((s) => s.addCustomDegreeProgression);
  const removeCustomDegreeProgression = useAppStore((s) => s.removeCustomDegreeProgression);
  const collapsedKeysGuide = useAppStore((s) => s.collapsedKeysGuide);
  const toggleKeysGuide = useAppStore((s) => s.toggleKeysGuide);
  const tonic = useAppStore((s) => s.selectedKeyTonic);
  const setTonic = useAppStore((s) => s.setSelectedKeyTonic);
  const mode = useAppStore((s) => s.selectedKeyMode);
  const setMode = useAppStore((s) => s.setSelectedKeyMode);
  const selectedMajorCadenceId = useAppStore((s) => s.selectedMajorCadenceId);
  const setSelectedMajorCadenceId = useAppStore((s) => s.setSelectedMajorCadenceId);
  const selectedMinorCadenceId = useAppStore((s) => s.selectedMinorCadenceId);
  const setSelectedMinorCadenceId = useAppStore((s) => s.setSelectedMinorCadenceId);
  const selectedCadenceId = mode === 'major' ? selectedMajorCadenceId : selectedMinorCadenceId;
  const setSelectedCadenceId = (id: string): void => {
    if (mode === 'major') {
      setSelectedMajorCadenceId(id);
    } else {
      setSelectedMinorCadenceId(id);
    }
  };
  const setProgressionInput = useAppStore((s) => s.setProgressionInput);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const activeStrings = useMemo(
    () => resolveTuningStrings(tuningId, customStrings, customTunings),
    [tuningId, customStrings, customTunings],
  );

  const { t } = createTranslator(locale);
  const [highlightCadenceOnCircle, setHighlightCadenceOnCircle] = useState(true);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customNameInput, setCustomNameInput] = useState('');
  const [customNumeralsInput, setCustomNumeralsInput] = useState('I vi IV V');
  const [customDescInput, setCustomDescInput] = useState('');
  const [customFormMode, setCustomFormMode] = useState<'major' | 'minor'>('major');
  const [customModeLocked, setCustomModeLocked] = useState(false);
  const previewSeqRef = useRef(0);

  const keyDetails = useMemo(() => {
    if (mode === 'major') {
      const info = Key.majorKey(tonic);
      return {
        chords: info.chords,
        grades: info.grades,
        scale: info.scale,
        relative: `${info.minorRelative} ${t('keys_minor').toLowerCase()}`,
        alteration: info.alteration,
      };
    }
    const info = Key.minorKey(tonic);
    return {
      chords: info.natural.chords,
      grades: info.natural.grades,
      scale: info.natural.scale,
      relative: `${info.relativeMajor} ${t('keys_major').toLowerCase()}`,
      alteration: info.alteration,
    };
  }, [tonic, mode, t]);

  const allCadences = useMemo(
    () =>
      Array.of(
        ...customDegreeProgressions
          .filter((cp) => (cp.mode ?? inferModeFromNumerals(cp.numerals)) === mode)
          .map((cp) => ({
            id: cp.id,
            label: `★ ${cp.name} (${cp.numerals.join(' - ')})`,
            numerals: cp.numerals,
            description: cp.description?.trim() || undefined,
            isCustom: true,
            relativeMajorDegrees: false,
          })),
        ...ALL_DEGREE_CADENCES.filter((c) => c.mode === mode).map((c) => ({
          id: c.id,
          label: c.label,
          numerals: c.numerals,
          description: locale === 'ru' ? c.descriptionRu : c.descriptionEn,
          isCustom: false,
          relativeMajorDegrees: Boolean(c.relativeMajorDegrees),
        })),
      ),
    [customDegreeProgressions, locale, mode],
  );

  const buildCadenceChordsForCurrentKey = (cad: {
    numerals: readonly string[];
    relativeMajorDegrees: boolean;
  }): string[] => {
    const baseTonicForDegrees =
      mode === 'minor' && cad.relativeMajorDegrees ? Key.minorKey(tonic).relativeMajor : tonic;
    return buildProgressionFromDegrees(baseTonicForDegrees, cad.numerals);
  };

  const activeCadence = allCadences.find((c) => c.id === selectedCadenceId) ?? allCadences.at(0);
  const generatedChordsList = activeCadence ? buildCadenceChordsForCurrentKey(activeCadence) : [];
  const generatedCadenceChords = generatedChordsList.join(' ');

  const handlePlayCadence = async (): Promise<void> => {
    if (generatedChordsList.length === 0) return;
    const session = previewSeqRef.current + 1;
    previewSeqRef.current = session;
    for (const sym of generatedChordsList) {
      if (previewSeqRef.current !== session) return;
      const voicing = generateChordVoicings(sym, activeStrings, 8).at(0);
      if (voicing) {
        await ukuleleSynth.playChordVoicing(voicing.frets, activeStrings, 'down', 0.025);
      }
      await new Promise((r) => window.setTimeout(r, 520));
    }
  };

  const handleCustomNumeralsChange = (nextVal: string): void => {
    setCustomNumeralsInput(nextVal);
    if (!customModeLocked) {
      const tokens = nextVal
        .replace(/[|,;/]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter((tok) => tok.length > 0);
      if (tokens.length > 0) {
        setCustomFormMode(inferModeFromNumerals(tokens));
      }
    }
  };

  const handleSaveCustomDegreeProg = (): void => {
    const tokens = customNumeralsInput
      .replace(/[|,;/]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter((tok) => tok.length > 0);
    if (tokens.length === 0) return;
    const finalName = customNameInput.trim() || tokens.join(' - ');
    const finalDesc = customDescInput.trim() || undefined;
    const newId = `user-deg-${crypto.randomUUID()}`;
    const finalCustomMode = customModeLocked ? customFormMode : inferModeFromNumerals(tokens);
    addCustomDegreeProgression({
      id: newId,
      name: finalName,
      numerals: tokens,
      description: finalDesc,
      mode: finalCustomMode,
    });
    if (finalCustomMode === 'major') {
      setSelectedMajorCadenceId(newId);
    } else {
      setSelectedMinorCadenceId(newId);
    }
    if (finalCustomMode !== mode) {
      setMode(finalCustomMode);
    }
    setCustomNameInput('');
    setCustomDescInput('');
    setCustomModeLocked(false);
    setShowCustomForm(false);
  };

  return (
    <div className="space-y-5">
      <ModuleGuideBanner
        title={t('keys_guide_title')}
        body={t('keys_guide_body')}
        collapsed={collapsedKeysGuide}
        onToggle={toggleKeysGuide}
        accentClass="cyan"
      />

      <section className="p-4 rounded border border-border-subtle bg-bg-secondary grid grid-cols-1 lg:grid-cols-[1fr_272px] gap-4 items-center">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-code text-sm font-bold text-accent-purple">{t('keys_title')}</h2>

            <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5 font-code text-xs">
              <button
                type="button"
                data-tip={t('keys_mode_major_tip')}
                onClick={() => setMode('major')}
                className={`px-3 py-1 rounded cursor-pointer ${
                  mode === 'major' ? 'bg-accent-cyan text-bg-primary font-bold' : 'text-fg-muted'
                }`}
              >
                {t('keys_major')}
              </button>
              <button
                type="button"
                data-tip={t('keys_mode_minor_tip')}
                onClick={() => setMode('minor')}
                className={`px-3 py-1 rounded cursor-pointer ${
                  mode === 'minor' ? 'bg-accent-cyan text-bg-primary font-bold' : 'text-fg-muted'
                }`}
              >
                {t('keys_minor')}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {KEY_TONICS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTonic(item)}
                className={`px-3 py-1 rounded border font-code text-xs cursor-pointer ${
                  tonic === item
                    ? 'bg-accent-purple text-bg-primary border-accent-purple font-bold'
                    : 'bg-bg-primary border-border-subtle text-fg-primary hover:border-accent-purple'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_0.66fr_1.34fr] gap-3 pt-2 border-t border-border-subtle font-code text-xs">
            <div
              data-tip={t('keys_relative_tip')}
              className="p-2.5 rounded bg-bg-primary border border-border-subtle cursor-help"
            >
              <span className="text-fg-muted block mb-1">{t('keys_relative')}:</span>
              <strong className="text-accent-green">{keyDetails.relative}</strong>
            </div>
            <div
              data-tip={t('keys_signature_tip')}
              className="p-2.5 rounded bg-bg-primary border border-border-subtle cursor-help"
            >
              <span className="text-fg-muted block mb-1">{t('keys_key_signature')}:</span>
              <strong className="text-accent-orange">
                {keyDetails.alteration === 0
                  ? '0'
                  : keyDetails.alteration > 0
                    ? `${keyDetails.alteration}♯`
                    : `${Math.abs(keyDetails.alteration)}♭`}
              </strong>
            </div>
            <div
              data-tip={t('keys_scale_notes_tip')}
              className="p-2.5 rounded bg-bg-primary border border-border-subtle cursor-help"
            >
              <span className="text-fg-muted block mb-1">{t('keys_scale_notes')}:</span>
              <strong className="text-accent-cyan">{keyDetails.scale.join(' · ')}</strong>
            </div>
          </div>

          {/* Типовые прогрессии в этой тональности */}
          <div className="pt-2 border-t border-border-subtle space-y-2 font-code text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-fg-muted">{t('keys_cadences_title')}:</span>
              <button
                type="button"
                onClick={() => {
                  const nextOpen = !showCustomForm;
                  if (nextOpen) {
                    const defaultTokens = customNumeralsInput
                      .replace(/[|,;/]+/g, ' ')
                      .trim()
                      .split(/\s+/)
                      .filter((tok) => tok.length > 0);
                    setCustomFormMode(
                      defaultTokens.length > 0 ? inferModeFromNumerals(defaultTokens) : mode,
                    );
                    setCustomModeLocked(false);
                  }
                  setShowCustomForm(nextOpen);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-border-subtle bg-bg-tertiary text-accent-purple hover:border-accent-purple cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>{t('keys_custom_add_btn')}</span>
              </button>
            </div>

            {showCustomForm && (
              <div className="p-2.5 rounded border border-accent-purple/40 bg-bg-primary space-y-2">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={customNameInput}
                    onChange={(e) => setCustomNameInput(e.target.value)}
                    placeholder={t('keys_custom_name_placeholder')}
                    className="flex-1 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-secondary text-fg-primary outline-none focus:border-accent-purple"
                  />
                  <input
                    type="text"
                    value={customNumeralsInput}
                    onChange={(e) => handleCustomNumeralsChange(e.target.value)}
                    placeholder={t('keys_custom_numerals_placeholder')}
                    className="flex-1 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-secondary text-accent-cyan font-bold outline-none focus:border-accent-cyan"
                  />
                  <div className="inline-flex rounded border border-border-subtle bg-bg-secondary p-0.5 shrink-0 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomFormMode('major');
                        setCustomModeLocked(true);
                      }}
                      className={`px-2.5 py-1 rounded cursor-pointer ${
                        customFormMode === 'major'
                          ? 'bg-accent-cyan text-bg-primary font-bold'
                          : 'text-fg-muted hover:text-fg-primary'
                      }`}
                    >
                      {t('keys_major')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomFormMode('minor');
                        setCustomModeLocked(true);
                      }}
                      className={`px-2.5 py-1 rounded cursor-pointer ${
                        customFormMode === 'minor'
                          ? 'bg-accent-cyan text-bg-primary font-bold'
                          : 'text-fg-muted hover:text-fg-primary'
                      }`}
                    >
                      {t('keys_minor')}
                    </button>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={customDescInput}
                    onChange={(e) => setCustomDescInput(e.target.value)}
                    placeholder={t('keys_custom_desc_placeholder')}
                    className="flex-1 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-secondary text-fg-secondary outline-none focus:border-accent-cyan"
                  />
                  <button
                    type="button"
                    disabled={!customNumeralsInput.trim()}
                    onClick={handleSaveCustomDegreeProg}
                    className="px-3 py-1.5 rounded bg-accent-purple text-bg-primary font-bold hover:opacity-90 cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    {t('keys_custom_save_btn')}
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <SearchableDropdown
                options={allCadences.map<DropdownOptionItem>((cad) => {
                  const previewChords = buildCadenceChordsForCurrentKey(cad).join(' ');
                  return {
                    value: cad.id,
                    label: cad.label,
                    secondaryLabel: `→ ${previewChords}`,
                    searchKeywords: previewChords,
                    tooltip: cad.description,
                  };
                })}
                value={activeCadence?.id ?? ''}
                onChange={setSelectedCadenceId}
                searchPlaceholder={t('dropdown_search_placeholder')}
                triggerClassName="min-w-0 flex-1"
                menuWidthClassName="w-full"
                maxHeightClassName="max-h-64"
                triggerTooltip={activeCadence?.description}
              />

              <div className="flex items-center gap-1.5 shrink-0">
                {activeCadence?.isCustom && (
                  <button
                    type="button"
                    onClick={() => removeCustomDegreeProgression(activeCadence.id)}
                    title="Удалить"
                    className="p-1.5 rounded border border-border-subtle bg-bg-tertiary text-fg-muted hover:text-accent-red cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  data-tip={t('keys_play_cadence_tip')}
                  onClick={() => void handlePlayCadence()}
                  aria-label={t('keys_play_cadence_tip')}
                  className="p-1.5 rounded border border-accent-cyan/40 bg-accent-cyan/15 text-accent-cyan hover:bg-accent-cyan/25 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  data-tip={t('keys_highlight_cadence_tip')}
                  onClick={() => setHighlightCadenceOnCircle((prev) => !prev)}
                  aria-label={t('keys_highlight_cadence_tip')}
                  className={`p-1.5 rounded border cursor-pointer ${
                    highlightCadenceOnCircle
                      ? 'border-accent-orange bg-accent-orange/20 text-accent-orange'
                      : 'border-border-subtle bg-bg-tertiary text-fg-secondary hover:border-accent-orange hover:text-accent-orange'
                  }`}
                >
                  <CircleDot className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProgressionInput(generatedCadenceChords);
                    setActiveTab('analyzer');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-accent-green text-bg-primary font-bold hover:opacity-90 cursor-pointer whitespace-nowrap"
                >
                  <span>{t('keys_go_analyzer')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <CircleOfFifthsSvg
          selectedTonic={tonic}
          selectedMode={mode}
          highlightedChords={highlightCadenceOnCircle ? generatedChordsList : []}
          onSelectTonicAndMode={(nextTonic, nextMode) => {
            setTonic(nextTonic);
            setMode(nextMode);
          }}
        />
      </section>

      <section className="space-y-3">
        <h3 className="font-code text-xs font-bold text-accent-cyan">
          {t('keys_diatonic_chords')} ({tonic}{' '}
          {mode === 'major' ? t('keys_major') : t('keys_minor')})
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {keyDetails.chords.map((chordSymbol, idx) => {
            const voicing = generateChordVoicings(chordSymbol, activeStrings, 8).at(0);
            const grade = keyDetails.grades.at(idx) ?? '';
            const degreeTooltip =
              locale === 'ru'
                ? `${idx + 1}-я ступень (${grade}) тональности ${tonic} ${mode === 'major' ? t('keys_major').toLowerCase() : t('keys_minor').toLowerCase()}`
                : `Degree ${idx + 1} (${grade}) of ${tonic} ${mode}`;

            return (
              <div
                key={`${chordSymbol}-${idx}`}
                className="p-2.5 rounded border border-border-subtle bg-bg-secondary flex flex-col items-center gap-2"
              >
                <div className="w-full flex items-center justify-between font-code text-xs">
                  <span
                    data-tip={degreeTooltip}
                    className="px-1.5 py-0.5 rounded bg-bg-tertiary text-accent-pink font-bold cursor-help"
                  >
                    {grade}
                  </span>
                  {voicing && (
                    <button
                      type="button"
                      onClick={() =>
                        void ukuleleSynth.playChordVoicing(
                          voicing.frets,
                          activeStrings,
                          'down',
                          0.025,
                        )
                      }
                      className="text-accent-green hover:opacity-80 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {voicing && (
                  <>
                    <ChordDiagramSvg
                      symbol={chordSymbol}
                      voicing={voicing}
                      tuningStrings={activeStrings}
                      leftHanded={leftHanded}
                      compact
                    />
                    <div className="mt-auto">
                      <VoicingBadgesLine
                        symbol={chordSymbol}
                        frets={voicing.frets}
                        tuningStrings={activeStrings}
                        t={t}
                      />
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
