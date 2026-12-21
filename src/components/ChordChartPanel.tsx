import { ChevronLeft, ChevronRight, Printer, Volume2 } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { UKULELE_CHART_CHORDS } from '../theory/chord-catalog';
import { generateChordVoicings } from '../theory/chord-generator';
import {
  BASIC_MINIMUM_CHART_CHORDS,
  buildVoicingFromFrets,
  CORE_TWENTY_FIVE_CHART_CHORDS,
  EASY_VOICINGS_CHART_CHORDS,
  type HardcodedChartChord,
} from '../theory/chord-table-presets';
import { getChromaticRoots } from '../theory/fretboard-math';
import type { ChordVoicing } from '../types/music';
import { ChordDiagramSvg } from './ChordDiagramSvg';
import { ChordIntervalStrip } from './ChordIntervalStrip';
import { VoicingBadgesLine } from './VoicingBadgesLine';

interface ChordChartPanelProps {
  tuningStrings: readonly [string, string, string, string];
  leftHanded: boolean;
  onBeforePrint?: () => void;
}

type ChartScopeId = 'min' | 'core' | 'easy' | 'ukulele' | 'all';

const ALL_CHART_CHORDS = getChromaticRoots().flatMap((r) =>
  Array.of(
    r.id,
    `${r.id}m`,
    `${r.id}5`,
    `${r.id}7`,
    `${r.id}maj7`,
    `${r.id}m7`,
    `${r.id}6`,
    `${r.id}add9`,
    `${r.id}9`,
    `${r.id}sus4`,
    `${r.id}dim`,
  ),
);

type ChartSectionId = 'major' | 'minor' | 'seventh' | 'other';

const NOTE_STEP_ORDER: Record<string, number> = {
  C: 0,
  D: 1,
  E: 2,
  F: 3,
  G: 4,
  A: 5,
  B: 6,
};

function compareChordsByCdefgab(a: string, b: string): number {
  const matchA = a.match(/^([A-G])([#b]?)(.*)$/);
  const matchB = b.match(/^([A-G])([#b]?)(.*)$/);
  const letterA = matchA?.at(1) ?? 'C';
  const letterB = matchB?.at(1) ?? 'C';
  const stepDiff = (NOTE_STEP_ORDER[letterA] ?? 0) - (NOTE_STEP_ORDER[letterB] ?? 0);
  if (stepDiff !== 0) return stepDiff;

  const accOrder = (acc: string): number => (acc === 'b' ? -1 : acc === '#' ? 1 : 0);
  const accDiff = accOrder(matchA?.at(2) ?? '') - accOrder(matchB?.at(2) ?? '');
  if (accDiff !== 0) return accDiff;

  return (matchA?.at(3) ?? '').localeCompare(matchB?.at(3) ?? '');
}

function classifyChartCategory(symbol: string): ChartSectionId {
  if (symbol.includes('7')) return 'seventh';
  if (/^[A-G][#b]?m(?!aj)/.test(symbol)) return 'minor';
  if (/^[A-G][#b]?$/.test(symbol)) return 'major';
  return 'other';
}

function resolveUkulelePreferredVoicing(
  chordSymbol: string,
  tuningStrings: readonly [string, string, string, string],
): ChordVoicing | undefined {
  return (
    generateChordVoicings(chordSymbol, tuningStrings, 6, { omissionMode: 'omit-fifth' }).at(0) ??
    generateChordVoicings(chordSymbol, tuningStrings, 6, { omissionMode: 'rootless' }).at(0)
  );
}

/**
 * Отображает раздел «Таблица» с 5 наборами аккордов, стрелками < x/y > и верхней шкалой интервалов.
 */
export function ChordChartPanel({
  tuningStrings,
  leftHanded,
  onBeforePrint,
}: ChordChartPanelProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const tuningId = useAppStore((s) => s.tuningId);
  const chartCustomVoicings = useAppStore((s) => s.chartCustomVoicings);
  const setChartCustomVoicing = useAppStore((s) => s.setChartCustomVoicing);
  const { t } = createTranslator(locale);

  const [chartScope, setChartScope] = useState<ChartScopeId>('min');
  const [selectedBySection, setSelectedBySection] = useState<
    Partial<Record<ChartSectionId, string>>
  >({});
  const [expandedDescriptions, setExpandedDescriptions] = useState<
    Partial<Record<ChartSectionId, boolean>>
  >({});

  const scopeButtons: Array<{ id: ChartScopeId; label: string; tip: string }> = Array.of(
    { id: 'min', label: t('chords_chart_min'), tip: t('chords_chart_tip_min') },
    { id: 'core', label: t('chords_chart_core'), tip: t('chords_chart_tip_core') },
    { id: 'easy', label: t('chords_chart_easy'), tip: t('chords_chart_tip_easy') },
    { id: 'ukulele', label: t('chords_chart_ukulele'), tip: t('chords_chart_tip_ukulele') },
    { id: 'all', label: t('chords_chart_all'), tip: t('chords_chart_tip_all') },
  );

  // Собираем список элементов с полным набором вариаций для переключения < x/y >
  const resolvedEntries = useMemo(() => {
    const buildVoicingList = (
      symbol: string,
      preferredFrets?: readonly [number, number, number, number],
    ): ChordVoicing[] => {
      const generated = generateChordVoicings(symbol, tuningStrings, 12, {
        omissionMode: 'all',
      });
      const list: ChordVoicing[] = [];
      const seen = new Set<string>();

      if (preferredFrets) {
        const prefKey = preferredFrets.join('-');
        const matchedGen = generated.find((v) => v.frets.join('-') === prefKey);
        list.push(matchedGen ?? buildVoicingFromFrets(preferredFrets));
        seen.add(prefKey);
      } else if (chartScope === 'ukulele') {
        const ukeFirst = resolveUkulelePreferredVoicing(symbol, tuningStrings);
        if (ukeFirst) {
          list.push(ukeFirst);
          seen.add(ukeFirst.frets.join('-'));
        }
      } else if (chartScope === 'easy' || chartScope === 'all') {
        const stdFirst = generateChordVoicings(symbol, tuningStrings, 8).at(0);
        if (stdFirst) {
          list.push(stdFirst);
          seen.add(stdFirst.frets.join('-'));
        }
      }

      for (const item of generated) {
        const k = item.frets.join('-');
        if (!seen.has(k)) {
          seen.add(k);
          list.push(item);
        }
      }
      return list;
    };

    const isGceaTuning = tuningId === 'high-g' || tuningId === 'low-g';

    const rawItems: Array<{ symbol: string; preferred?: HardcodedChartChord['frets'] }> =
      chartScope === 'min'
        ? BASIC_MINIMUM_CHART_CHORDS.map((x) => ({
            symbol: x.chord,
            preferred: isGceaTuning ? x.frets : undefined,
          }))
        : chartScope === 'core'
          ? CORE_TWENTY_FIVE_CHART_CHORDS.map((x) => ({
              symbol: x.chord,
              preferred: isGceaTuning ? x.frets : undefined,
            }))
          : chartScope === 'easy'
            ? EASY_VOICINGS_CHART_CHORDS.map((sym) => ({ symbol: sym }))
            : chartScope === 'ukulele'
              ? UKULELE_CHART_CHORDS.map((sym) => ({ symbol: sym }))
              : ALL_CHART_CHORDS.map((sym) => ({ symbol: sym }));

    return rawItems
      .map((item) => ({
        symbol: item.symbol,
        voicings: buildVoicingList(item.symbol, item.preferred),
      }))
      .filter((entry) => entry.voicings.length > 0);
  }, [chartScope, tuningStrings, tuningId]);

  const groupedSections = useMemo(() => {
    const sections = Array.of(
      {
        id: 'major' as const,
        title: t('chord_group_major'),
        description: t('chords_chart_group_desc_major'),
        items: [] as typeof resolvedEntries,
      },
      {
        id: 'minor' as const,
        title: t('chord_group_minor'),
        description: t('chords_chart_group_desc_minor'),
        items: [] as typeof resolvedEntries,
      },
      {
        id: 'seventh' as const,
        title: t('chord_group_seventh'),
        description: t('chords_chart_group_desc_seventh'),
        items: [] as typeof resolvedEntries,
      },
      {
        id: 'other' as const,
        title: t('chord_group_other'),
        description: t('chords_chart_group_desc_other'),
        items: [] as typeof resolvedEntries,
      },
    );

    for (const entry of resolvedEntries) {
      const cat = classifyChartCategory(entry.symbol);
      const sec = sections.find((s) => s.id === cat);
      sec?.items.push(entry);
    }

    for (const sec of sections) {
      sec.items.sort((a, b) => compareChordsByCdefgab(a.symbol, b.symbol));
    }

    return sections.filter((s) => s.items.length > 0);
  }, [resolvedEntries, t]);

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap rounded border border-border-subtle bg-bg-secondary p-0.5 font-code text-xs">
          {scopeButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              data-tip={btn.tip}
              onClick={() => {
                setChartScope(btn.id);
                setSelectedBySection({});
              }}
              className={`px-3 py-1 rounded cursor-pointer ${
                chartScope === btn.id
                  ? 'bg-accent-cyan text-bg-primary font-bold'
                  : 'text-fg-muted hover:text-fg-primary'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            onBeforePrint?.();
            window.setTimeout(() => window.print(), 0);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-subtle bg-bg-secondary font-code text-xs text-fg-primary hover:border-accent-cyan cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{t('viewer_print')}</span>
        </button>
      </div>

      {/* Компактная сетка A4 только для печати выбранных пользователем вариаций текущего раздела */}
      <div className="hidden print:block space-y-4 print-bw-clean">
        <div className="font-code text-xs font-bold border-b border-black pb-1">
          {tuningId === 'high-g'
            ? t('tuning_high_g')
            : tuningId === 'low-g'
              ? t('tuning_low_g')
              : tuningId === 'baritone'
                ? t('tuning_baritone')
                : tuningId === 'd-tuning'
                  ? t('tuning_d_tuning')
                  : `${t('tuning_custom')} (${tuningStrings.join('-')})`}
        </div>
        {groupedSections.map((section) => (
          <div key={`print-sec-${section.id}`} className="space-y-1.5 print-group-block">
            <h4 className="font-code text-xs font-bold border-b border-black pb-0.5 print-group-heading">
              {section.title}
            </h4>
            <div className="flex flex-wrap gap-1.5 print-grid-a4">
              {section.items.map((entry) => {
                const storageKey = `${chartScope}_${tuningId}_${entry.symbol}`;
                const savedFretsStr = chartCustomVoicings[storageKey];
                const foundIdx = savedFretsStr
                  ? entry.voicings.findIndex((v) => v.frets.join('-') === savedFretsStr)
                  : 0;
                const activeVoicing =
                  entry.voicings.at(Math.max(foundIdx, 0)) ?? entry.voicings.at(0);
                if (!activeVoicing) return null;

                return (
                  <ChordDiagramSvg
                    key={`print-${entry.symbol}`}
                    symbol={entry.symbol}
                    voicing={activeVoicing}
                    tuningStrings={tuningStrings}
                    leftHanded={leftHanded}
                    ultraCompact
                    showLike={false}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="no-print space-y-5">
        {groupedSections.map((section) => {
          const isDescExpanded = expandedDescriptions[section.id] === true;
          const activeChordInSection = selectedBySection[section.id] ?? null;
          const activeEntryInSection = activeChordInSection
            ? section.items.find((it) => it.symbol === activeChordInSection)
            : undefined;
          const activeStripVoicing = activeEntryInSection
            ? (() => {
                const sKey = `${chartScope}_${tuningId}_${activeEntryInSection.symbol}`;
                const saved = chartCustomVoicings[sKey];
                const idx = saved
                  ? activeEntryInSection.voicings.findIndex((v) => v.frets.join('-') === saved)
                  : 0;
                return (
                  activeEntryInSection.voicings.at(Math.max(idx, 0)) ??
                  activeEntryInSection.voicings.at(0)
                );
              })()
            : undefined;

          return (
            <section
              key={section.id}
              className="p-3.5 rounded border border-border-subtle bg-bg-secondary/50 space-y-3"
            >
              <div className="border-b border-border-subtle/70 pb-2 space-y-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedDescriptions((prev) => ({
                      ...prev,
                      [section.id]: !isDescExpanded,
                    }))
                  }
                  className="relative z-10 w-full py-1 flex items-center justify-between gap-2 text-left cursor-pointer select-none group"
                >
                  <span className="font-code text-xs font-bold text-accent-purple">
                    {section.title}
                  </span>
                  <span className="inline-flex items-center gap-1 font-code text-[11px] text-fg-muted group-hover:text-fg-primary shrink-0">
                    <span>
                      {isDescExpanded
                        ? t('guide_collapse')
                        : locale === 'ru'
                          ? 'Показать описание'
                          : 'Show description'}
                    </span>
                    <ChevronRight
                      className={`w-3.5 h-3.5 transition-transform duration-150 ${
                        isDescExpanded ? 'rotate-90' : 'rotate-0'
                      }`}
                    />
                  </span>
                </button>

                {isDescExpanded && (
                  <p className="font-code text-[11px] text-fg-secondary leading-relaxed pt-1">
                    {section.description}
                  </p>
                )}
              </div>

              {/* Шкала полутонов и интервалов прямо над сеткой карточек текущего раздела */}
              {activeChordInSection && activeStripVoicing && (
                <ChordIntervalStrip
                  chordSymbol={activeChordInSection}
                  frets={activeStripVoicing.frets}
                  tuningStrings={tuningStrings}
                  onClose={() =>
                    setSelectedBySection((prev) => ({
                      ...prev,
                      [section.id]: undefined,
                    }))
                  }
                />
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-3">
                {section.items.map((entry) => {
                  const storageKey = `${chartScope}_${tuningId}_${entry.symbol}`;
                  const savedFretsStr = chartCustomVoicings[storageKey];
                  const foundIdx = savedFretsStr
                    ? entry.voicings.findIndex((v) => v.frets.join('-') === savedFretsStr)
                    : 0;
                  const currentIndex = Math.max(foundIdx, 0);
                  const activeVoicing = entry.voicings.at(currentIndex) ?? entry.voicings.at(0);
                  if (!activeVoicing) return null;

                  const isSelected = activeChordInSection === entry.symbol;
                  const totalCount = entry.voicings.length;

                  const cycleVoicing = (delta: -1 | 1): void => {
                    if (totalCount <= 1) return;
                    const nextIdx = (currentIndex + delta + totalCount) % totalCount;
                    const chosen = entry.voicings.at(nextIdx);
                    if (chosen) {
                      setChartCustomVoicing(storageKey, chosen.frets.join('-'));
                    }
                  };

                  return (
                    <div
                      key={entry.symbol}
                      onClick={() =>
                        setSelectedBySection((prev) => ({
                          ...prev,
                          [section.id]: entry.symbol,
                        }))
                      }
                      className={`min-w-0 overflow-hidden px-1 py-2 rounded border flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-accent-orange bg-accent-orange/10 ring-1 ring-accent-orange'
                          : 'border-border-subtle bg-bg-secondary hover:border-border-strong'
                      }`}
                    >
                      {/* Номер текущей вариации x/y сверху */}
                      <div className="font-code text-[11px] font-semibold text-fg-secondary leading-none">
                        {currentIndex + 1}/{totalCount}
                      </div>

                      {/* Центральный ряд: стрелки < и > по бокам, адаптированные под ширину мобильного экрана */}
                      <div className="w-full min-w-0 flex items-center justify-center gap-0.5">
                        {totalCount > 1 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cycleVoicing(-1);
                            }}
                            className="p-0.5 rounded text-fg-muted hover:bg-bg-tertiary hover:text-accent-cyan cursor-pointer shrink-0"
                          >
                            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                          </button>
                        ) : (
                          <span className="w-4 sm:w-6 shrink-0" />
                        )}

                        <div className="min-w-0 flex-1 flex justify-center">
                          <ChordDiagramSvg
                            symbol={entry.symbol}
                            voicing={activeVoicing}
                            tuningStrings={tuningStrings}
                            leftHanded={leftHanded}
                            compact
                            showLike
                          />
                        </div>

                        {totalCount > 1 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cycleVoicing(1);
                            }}
                            className="p-0.5 rounded text-fg-muted hover:bg-bg-tertiary hover:text-accent-cyan cursor-pointer shrink-0"
                          >
                            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                          </button>
                        ) : (
                          <span className="w-4 sm:w-6 shrink-0" />
                        )}
                      </div>

                      <div className="mt-auto w-full flex flex-col items-center gap-1.5">
                        <div className="min-h-[28px] flex items-start justify-center">
                          <VoicingBadgesLine
                            symbol={entry.symbol}
                            frets={activeVoicing.frets}
                            tuningStrings={tuningStrings}
                            t={t}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void ukuleleSynth.playChordVoicing(
                              activeVoicing.frets,
                              tuningStrings,
                              'down',
                              0.025,
                            );
                          }}
                          className={`w-full inline-flex items-center justify-center gap-1 py-1 rounded border font-code text-[11px] transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-accent-orange/50 bg-accent-orange/15 text-accent-orange font-bold hover:border-accent-orange'
                              : 'border-border-subtle bg-bg-primary text-accent-green hover:border-accent-green'
                          }`}
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>{activeVoicing.frets.map((f) => (f < 0 ? '×' : f)).join(' ')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
