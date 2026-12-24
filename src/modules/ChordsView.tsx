import { Volume2 } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { BarreTrainerPanel } from '../components/BarreTrainerPanel';
import { ChordChartPanel } from '../components/ChordChartPanel';
import { ChordDiagramSvg } from '../components/ChordDiagramSvg';
import { ChordIntervalStrip } from '../components/ChordIntervalStrip';
import { ChordMagicPanel } from '../components/ChordMagicPanel';
import { FavoriteChordsSection } from '../components/FavoriteChordsSection';
import { parseChordWithEnharmonicFallback } from '../components/MiniChordPianoSvg';
import { ModuleGuideBanner } from '../components/ModuleGuideBanner';
import { type DropdownOptionItem, SearchableDropdown } from '../components/SearchableDropdown';
import { VoicingBadgesLine } from '../components/VoicingBadgesLine';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import {
  formatChordSuffixDisplay,
  formatCompactChordSymbol,
  formatFullChordSymbol,
  getPlayableChordSuffixes,
  PRIMARY_CHORD_TYPES,
} from '../theory/chord-catalog';
import { generateChordVoicings, type VoicingOmissionMode } from '../theory/chord-generator';
import {
  describeChordFullName,
  describeIntervalLabel,
  findOneFingerNeighbors,
} from '../theory/chord-substitutions';
import { getChromaticRoots } from '../theory/fretboard-math';
import type { ChordVoicing } from '../types/music';
import { resolveTuningStrings } from '../utils/preset-toml';
import { theoryWorkerClient } from '../workers/worker-client';

const FLAT_TO_SHARP_ROOT_MAP: Readonly<Record<string, string>> = {
  Db: 'C#',
  Eb: 'D#',
  Gb: 'F#',
  Ab: 'G#',
  Bb: 'A#',
};

function extractSearchRootId(rawQuery: string): string | null {
  const match = /^([A-Ga-g])([#b]?)/.exec(rawQuery.trim());
  if (!match) return null;
  const letter = (match[1] ?? '').toUpperCase();
  const accidental = match[2] ?? '';
  const candidate = `${letter}${accidental}`;
  const normalized = FLAT_TO_SHARP_ROOT_MAP[candidate] ?? candidate;
  return getChromaticRoots().some((r) => r.id === normalized) ? normalized : null;
}

/**
 * Отображает справочник аккордов, таблицу, баррэ и подвижные формы.
 */
export function ChordsView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const customTunings = useAppStore((s) => s.customTunings);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const root = useAppStore((s) => s.selectedChordRoot);
  const type = useAppStore((s) => s.selectedChordType);
  const setSelectedChord = useAppStore((s) => s.setSelectedChord);
  const collapsedChordsGuide = useAppStore((s) => s.collapsedChordsGuide);
  const toggleChordsGuide = useAppStore((s) => s.toggleChordsGuide);

  const activeStrings = useMemo(
    () => resolveTuningStrings(tuningId, customStrings, customTunings),
    [tuningId, customStrings, customTunings],
  );

  const { t } = createTranslator(locale);
  const [subMode, setSubMode] = useState<'library' | 'chart' | 'barre' | 'magic'>('library');
  const [printTarget, setPrintTarget] = useState<'chart' | 'favorites'>('chart');
  const [omissionMode, setOmissionMode] = useState<VoicingOmissionMode>('standard');
  const [allowMutedStrings, setAllowMutedStrings] = useState(false);
  const [voicingsState, setVoicingsState] = useState<{
    signature: string;
    list: ChordVoicing[];
  }>({ signature: '', list: [] });
  const [selectedVoicingIdx, setSelectedVoicingIdx] = useState<number>(0);
  const [dropdownSearchQuery, setDropdownSearchQuery] = useState<string>('');

  const symbol = type === 'maj' ? root : `${root}${type}`;
  const currentSearchSignature = `${symbol}|${activeStrings.join('-')}|${omissionMode}|${allowMutedStrings ? 1 : 0}`;
  const chordMeta = useMemo(() => parseChordWithEnharmonicFallback(symbol), [symbol]);
  const displayedChordTypes = useMemo(() => {
    if (PRIMARY_CHORD_TYPES.some((ct) => ct.id === type)) {
      return PRIMARY_CHORD_TYPES;
    }
    return Array.of(...PRIMARY_CHORD_TYPES, {
      id: type,
      label: formatChordSuffixDisplay(type),
    });
  }, [type]);

  const searchedRootId = useMemo(
    () => extractSearchRootId(dropdownSearchQuery),
    [dropdownSearchQuery],
  );
  const effectiveSearchRoot = searchedRootId ?? root;
  const isCrossRootSearch = searchedRootId !== null && searchedRootId !== root;

  // Показываем все типы аккордов, играбельные на укулеле (включая сокращённые укулеле-формы)
  const playableSuffixes = useMemo(
    () =>
      getPlayableChordSuffixes(effectiveSearchRoot, activeStrings, {
        omissionMode: 'all',
        allowMutedStrings,
      }),
    [effectiveSearchRoot, activeStrings, allowMutedStrings],
  );

  const hasStandardVoicings = useMemo(
    () =>
      generateChordVoicings(symbol, activeStrings, 12, {
        omissionMode: 'standard',
        allowMutedStrings,
      }).length > 0,
    [symbol, activeStrings, allowMutedStrings],
  );

  const hasOmitFifthVoicings = useMemo(
    () =>
      generateChordVoicings(symbol, activeStrings, 12, {
        omissionMode: 'omit-fifth',
        allowMutedStrings,
      }).length > 0,
    [symbol, activeStrings, allowMutedStrings],
  );

  const hasRootlessVoicings = useMemo(
    () =>
      generateChordVoicings(symbol, activeStrings, 12, {
        omissionMode: 'rootless',
        allowMutedStrings,
      }).length > 0,
    [symbol, activeStrings, allowMutedStrings],
  );

  const hasMutedOnlyVoicings = useMemo(
    () =>
      generateChordVoicings(symbol, activeStrings, 12, {
        omissionMode: 'muted-only',
        allowMutedStrings: true,
      }).length > 0,
    [symbol, activeStrings],
  );

  useEffect(() => {
    const fallbackMode = hasStandardVoicings ? 'standard' : 'all';
    if (omissionMode === 'standard' && !hasStandardVoicings) {
      setOmissionMode('all');
    } else if (omissionMode === 'omit-fifth' && !hasOmitFifthVoicings) {
      setOmissionMode(fallbackMode);
    } else if (omissionMode === 'rootless' && !hasRootlessVoicings) {
      setOmissionMode(fallbackMode);
    } else if (omissionMode === 'muted-only' && !hasMutedOnlyVoicings) {
      setOmissionMode(fallbackMode);
    }
  }, [
    omissionMode,
    hasStandardVoicings,
    hasOmitFifthVoicings,
    hasRootlessVoicings,
    hasMutedOnlyVoicings,
  ]);

  useEffect(() => {
    let active = true;
    void theoryWorkerClient
      .generateVoicingsAsync(symbol, activeStrings, { omissionMode, allowMutedStrings })
      .then((list) => {
        if (active) {
          setVoicingsState({ signature: currentSearchSignature, list });
          setSelectedVoicingIdx(0);
        }
      });
    return () => {
      active = false;
    };
  }, [symbol, activeStrings, omissionMode, allowMutedStrings, currentSearchSignature]);

  // Исключаем рассинхрон на 1 кадр между новым аккордом и старыми ладами при ожидании Web Worker
  const voicings = useMemo(() => {
    if (voicingsState.signature === currentSearchSignature) {
      return voicingsState.list;
    }
    return generateChordVoicings(symbol, activeStrings, 12, {
      omissionMode,
      allowMutedStrings,
    });
  }, [
    voicingsState,
    currentSearchSignature,
    symbol,
    activeStrings,
    omissionMode,
    allowMutedStrings,
  ]);

  const safeSelectedIdx =
    voicingsState.signature === currentSearchSignature ? selectedVoicingIdx : 0;
  const activeStripVoicing = voicings.at(safeSelectedIdx) ?? voicings.at(0) ?? null;

  const dropdownSuffixOptions = useMemo<DropdownOptionItem[]>(() => {
    const baseCrossList = playableSuffixes.includes('maj')
      ? Array.of('maj', ...playableSuffixes.filter((s) => s !== 'maj'))
      : playableSuffixes;
    const rawList = isCrossRootSearch
      ? baseCrossList
      : playableSuffixes.includes(type)
        ? playableSuffixes
        : Array.of(type, ...playableSuffixes);
    const seenLabels = new Set<string>();
    const options: DropdownOptionItem[] = [];
    for (const suf of rawList) {
      const label = formatChordSuffixDisplay(suf);
      if (seenLabels.has(label) && (isCrossRootSearch || suf !== type)) continue;
      seenLabels.add(label);
      const itemSym = suf === 'maj' ? effectiveSearchRoot : `${effectiveSearchRoot}${suf}`;
      const fullWithRoot = formatFullChordSymbol(itemSym);
      const compactWithRoot = formatCompactChordSymbol(itemSym);
      const compactSuffix = compactWithRoot.replace(/^[A-G](?:#|b)?/, '');

      options.push({
        value: isCrossRootSearch ? `${effectiveSearchRoot}::${suf}` : suf,
        label: isCrossRootSearch ? fullWithRoot : label,
        secondaryLabel: suf !== label ? suf : undefined,
        searchKeywords: Array.of(suf, itemSym, fullWithRoot, compactWithRoot, compactSuffix).join(
          ' ',
        ),
        tooltip: describeChordFullName(itemSym, locale),
      });
    }
    return options;
  }, [playableSuffixes, type, effectiveSearchRoot, isCrossRootSearch, locale]);

  const oneFingerNeighbors = useMemo(() => {
    const first = voicings.at(0);
    if (!first) return [];
    return findOneFingerNeighbors(first.frets, activeStrings, symbol);
  }, [voicings, activeStrings, symbol]);

  const handleSelectChordTypeFromDropdown = (nextSelection: string): void => {
    const parts = nextSelection.split('::');
    const targetRoot = parts.length === 2 && parts[0] ? parts[0] : root;
    const nextType = parts.length === 2 && parts[1] ? parts[1] : nextSelection;

    setSelectedChord(targetRoot, nextType);
    const nextSym = nextType === 'maj' ? targetRoot : `${targetRoot}${nextType}`;
    const hasInCurrentMode =
      generateChordVoicings(nextSym, activeStrings, 12, {
        omissionMode,
        allowMutedStrings,
      }).length > 0;
    if (!hasInCurrentMode && omissionMode !== 'all') {
      setOmissionMode('all');
    }
  };

  return (
    <div className="space-y-6">
      <ModuleGuideBanner
        title={t('chords_guide_title')}
        body={t('chords_guide_body')}
        collapsed={collapsedChordsGuide}
        onToggle={toggleChordsGuide}
        accentClass="orange"
      />

      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-code text-sm font-bold text-accent-purple">
          {t('chords_title')}
          {subMode === 'library' && `: ${formatFullChordSymbol(symbol)}`}
        </h2>

        <div className="inline-flex flex-wrap rounded border border-border-subtle bg-bg-secondary p-0.5 font-code text-xs">
          {Array.of(
            { id: 'library' as const, label: t('chords_tab_library') },
            { id: 'chart' as const, label: t('chords_tab_chart') },
            { id: 'barre' as const, label: t('chords_tab_barre') },
            { id: 'magic' as const, label: t('chords_tab_magic') },
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubMode(tab.id)}
              className={`px-3 py-1 rounded cursor-pointer ${
                subMode === tab.id ? 'bg-accent-purple text-bg-primary font-bold' : 'text-fg-muted'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {subMode === 'library' && (
        <>
          <section className="no-print p-4 rounded border border-border-subtle bg-bg-secondary space-y-3">
            <div className="flex flex-wrap items-center gap-4 font-code text-xs text-fg-muted">
              <span>
                {t('chords_notes')}:{' '}
                <strong className="text-fg-primary">{chordMeta.notes.join(' - ')}</strong>
              </span>
              <span className="flex flex-wrap items-center gap-1">
                <span>{t('chords_intervals')}:</span>
                {chordMeta.intervals.map((iv, idx) => (
                  <span key={`${iv}-${idx}`} className="inline-flex items-center">
                    <strong
                      data-tip={describeIntervalLabel(iv, locale)}
                      className="text-accent-orange underline decoration-dotted cursor-help"
                    >
                      {iv}
                    </strong>
                    {idx < chordMeta.intervals.length - 1 && <span className="mx-1">-</span>}
                  </span>
                ))}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {getChromaticRoots().map((item) => {
                const isSelected = root === item.id || (item.flat !== null && root === item.flat);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedChord(item.id, type)}
                    className={`px-2.5 py-1 rounded border font-code text-xs cursor-pointer ${
                      isSelected
                        ? 'bg-accent-cyan text-bg-primary border-accent-cyan font-bold'
                        : 'bg-bg-primary border-border-subtle text-fg-primary hover:border-accent-cyan'
                    }`}
                  >
                    {item.flat ? `${item.sharp}/${item.flat}` : item.sharp}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {displayedChordTypes.map((ct) => {
                const isSelected = type === ct.id;
                const previewSym = ct.id === 'maj' ? root : `${root}${ct.id}`;
                return (
                  <button
                    key={ct.id}
                    type="button"
                    data-tip={describeChordFullName(previewSym, locale)}
                    onClick={() => setSelectedChord(root, ct.id)}
                    className={`px-2.5 py-1 rounded border font-code text-xs cursor-pointer ${
                      isSelected
                        ? 'bg-accent-purple text-bg-primary border-accent-purple font-bold'
                        : 'bg-bg-primary border-border-subtle text-fg-secondary hover:border-accent-purple'
                    }`}
                  >
                    {ct.label}
                  </button>
                );
              })}
            </div>

            {/* Строка 1: Выпадающий список всех аккордов с поиском, навигацией стрелками и увеличенной на 50% высотой */}
            <div className="flex flex-wrap items-center gap-2 font-code text-xs">
              <span className="text-fg-muted">{t('chords_all_types_label')}:</span>
              <SearchableDropdown
                options={dropdownSuffixOptions}
                value={type}
                onQueryChange={setDropdownSearchQuery}
                onChange={handleSelectChordTypeFromDropdown}
                searchPlaceholder={t('dropdown_search_placeholder')}
                searchCaseMode="strict-single-letter"
                triggerClassName="w-[210px]"
                menuWidthClassName="w-60"
                maxHeightClassName="max-h-80"
                triggerTooltip={describeChordFullName(symbol, locale)}
              />
            </div>

            {/* Строка 2: Чекбокс глушения слева и режимы аппликатур справа */}
            <div className="flex flex-wrap items-center justify-between gap-3 font-code text-xs">
              <label className="inline-flex items-center gap-1.5 text-fg-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowMutedStrings}
                  onChange={(e) => setAllowMutedStrings(e.target.checked)}
                  style={{ accentColor: '#cc3b3b' }}
                  className="cursor-pointer"
                />
                <span>
                  {t('chords_allow_muted')} (<span className="text-accent-red font-bold">×</span>)
                </span>
              </label>

              <div className="inline-flex flex-wrap rounded border border-border-subtle bg-bg-primary p-0.5">
                {Array.of(
                  {
                    id: 'standard' as const,
                    label: t('chords_voicing_standard'),
                    disabled: !hasStandardVoicings,
                  },
                  {
                    id: 'omit-fifth' as const,
                    label: t('chords_voicing_omit5'),
                    disabled: !hasOmitFifthVoicings,
                  },
                  {
                    id: 'rootless' as const,
                    label: t('chords_voicing_rootless'),
                    disabled: !hasRootlessVoicings,
                  },
                  {
                    id: 'muted-only' as const,
                    label: t('chords_voicing_muted'),
                    disabled: !hasMutedOnlyVoicings,
                  },
                  { id: 'all' as const, label: t('chords_voicing_all'), disabled: false },
                ).map((modeOpt) => (
                  <button
                    key={modeOpt.id}
                    type="button"
                    disabled={modeOpt.disabled}
                    onClick={() => setOmissionMode(modeOpt.id)}
                    className={`px-2 py-0.5 rounded ${
                      modeOpt.disabled
                        ? 'text-fg-muted/35 cursor-not-allowed'
                        : omissionMode === modeOpt.id
                          ? 'bg-accent-green text-bg-primary font-bold cursor-pointer'
                          : 'text-fg-muted hover:text-fg-primary cursor-pointer'
                    }`}
                  >
                    {modeOpt.label}
                  </button>
                ))}
              </div>
            </div>

            {oneFingerNeighbors.length > 0 && (
              <div className="pt-2 border-t border-border-subtle/60 flex flex-wrap items-center gap-2 font-code text-xs">
                <span className="text-fg-muted">{t('chords_one_finger_label')}:</span>
                {oneFingerNeighbors.map((nb) => (
                  <button
                    key={nb.symbol}
                    type="button"
                    data-tip={describeChordFullName(nb.symbol, locale)}
                    onClick={() => {
                      const m = nb.symbol.match(/^([A-G][#b]?)(.*)$/);
                      setSelectedChord(m?.at(1) ?? 'C', m?.at(2) || 'maj');
                    }}
                    className="px-2 py-0.5 rounded border border-border-subtle bg-bg-primary text-accent-green hover:border-accent-green cursor-pointer"
                  >
                    {formatFullChordSymbol(nb.symbol)} ({nb.frets.join('')})
                  </button>
                ))}
              </div>
            )}
          </section>

          {activeStripVoicing && (
            <ChordIntervalStrip
              chordSymbol={symbol}
              frets={activeStripVoicing.frets}
              tuningStrings={activeStrings}
            />
          )}

          <div className="no-print grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {voicings.map((v, idx) => {
              const isSelectedCard = idx === safeSelectedIdx;
              return (
                <div
                  key={`${v.frets.join('-')}-${idx}`}
                  onClick={() => setSelectedVoicingIdx(idx)}
                  className={`p-2.5 rounded border flex flex-col items-center gap-2 transition-colors cursor-pointer ${
                    isSelectedCard
                      ? 'border-accent-orange bg-accent-orange/10 ring-1 ring-accent-orange'
                      : 'border-border-subtle bg-bg-secondary hover:border-border-strong'
                  }`}
                >
                  <div className="w-full flex items-center justify-between font-code text-[11px] text-fg-muted">
                    <span>
                      {t('chords_variation')} #{idx + 1}
                    </span>
                  </div>
                  <ChordDiagramSvg
                    symbol={symbol}
                    voicing={v}
                    tuningStrings={activeStrings}
                    leftHanded={leftHanded}
                    compact
                    showLike
                    showExportSvg
                  />
                  <div className="mt-auto w-full flex flex-col items-center gap-2">
                    <VoicingBadgesLine
                      symbol={symbol}
                      frets={v.frets}
                      tuningStrings={activeStrings}
                      t={t}
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedVoicingIdx(idx);
                        void ukuleleSynth.playChordVoicing(v.frets, activeStrings, 'down', 0.025);
                      }}
                      className={`w-full inline-flex items-center justify-center gap-1 py-1 rounded border font-code text-[11px] transition-colors cursor-pointer ${
                        isSelectedCard
                          ? 'border-accent-orange/50 bg-accent-orange/15 text-accent-orange font-bold hover:border-accent-orange'
                          : 'border-border-subtle bg-bg-primary text-accent-green hover:border-accent-green'
                      }`}
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>{v.frets.map((f) => (f < 0 ? '×' : f)).join(' ')}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {subMode === 'chart' && (
        <div className={printTarget === 'favorites' ? 'no-print' : ''}>
          <ChordChartPanel
            tuningStrings={activeStrings}
            leftHanded={leftHanded}
            onBeforePrint={() => setPrintTarget('chart')}
          />
        </div>
      )}

      {subMode === 'barre' && (
        <BarreTrainerPanel tuningStrings={activeStrings} leftHanded={leftHanded} />
      )}

      {subMode === 'magic' && (
        <ChordMagicPanel tuningStrings={activeStrings} leftHanded={leftHanded} />
      )}

      <div className={subMode === 'chart' && printTarget !== 'favorites' ? 'no-print' : ''}>
        <FavoriteChordsSection
          leftHanded={leftHanded}
          onBeforePrint={() => setPrintTarget('favorites')}
        />
      </div>
    </div>
  );
}
