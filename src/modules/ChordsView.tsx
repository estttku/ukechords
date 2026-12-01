import { Chord } from '@tonaljs/tonal';
import { Printer, Volume2 } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { BarreTrainerPanel } from '../components/BarreTrainerPanel';
import { ChordDiagramSvg } from '../components/ChordDiagramSvg';
import { ChordMagicPanel } from '../components/ChordMagicPanel';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { generateChordVoicings } from '../theory/chord-generator';
import { describeIntervalLabel, findOneFingerNeighbors } from '../theory/chord-substitutions';
import { getChromaticRoots } from '../theory/fretboard-math';
import type { ChordVoicing, FavoriteChordItem, TuningId } from '../types/music';
import { getStandardTunings } from '../utils/preset-toml';
import { theoryWorkerClient } from '../workers/worker-client';

const CHORD_TYPES = Array.of(
  { id: 'maj', label: 'Major' },
  { id: 'm', label: 'm' },
  { id: '7', label: '7' },
  { id: 'maj7', label: 'maj7' },
  { id: 'm7', label: 'm7' },
  { id: 'dim', label: 'dim' },
  { id: 'aug', label: 'aug' },
  { id: 'sus2', label: 'sus2' },
  { id: 'sus4', label: 'sus4' },
  { id: 'add9', label: 'add9' },
  { id: '6', label: '6' },
  { id: 'm6', label: 'm6' },
  { id: '9', label: '9' },
  { id: 'm7b5', label: 'm7b5' },
);

const BASIC_CHART_CHORDS = Array.of(
  'C',
  'Cm',
  'C7',
  'Cmaj7',
  'D',
  'Dm',
  'D7',
  'Dm7',
  'E',
  'Em',
  'E7',
  'Em7',
  'F',
  'Fm',
  'F7',
  'Fmaj7',
  'G',
  'Gm',
  'G7',
  'Gm7',
  'A',
  'Am',
  'A7',
  'Am7',
  'Bb',
  'Bm',
  'B7',
  'Bm7b5',
);

const ALL_CHART_CHORDS = getChromaticRoots().flatMap((r) =>
  Array.of(r.id, `${r.id}m`, `${r.id}7`, `${r.id}maj7`, `${r.id}m7`, `${r.id}dim`),
);

function classifyFavoriteGroup(symbol: string): 'major' | 'minor' | 'seventh' | 'other' {
  if (symbol.includes('7')) return 'seventh';
  if (/^[A-G][#b]?m(?!aj)/.test(symbol)) return 'minor';
  if (/^[A-G][#b]?$/.test(symbol)) return 'major';
  return 'other';
}

export function ChordsView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const root = useAppStore((s) => s.selectedChordRoot);
  const type = useAppStore((s) => s.selectedChordType);
  const setSelectedChord = useAppStore((s) => s.setSelectedChord);
  const favorites = useAppStore((s) => s.favorites);

  const activeStrings = useMemo(
    () => (tuningId === 'custom' ? customStrings : getStandardTunings()[tuningId]),
    [tuningId, customStrings],
  );

  const { t } = createTranslator(locale);
  const [subMode, setSubMode] = useState<'library' | 'chart' | 'barre' | 'magic'>('library');
  const [chartScope, setChartScope] = useState<'basic' | 'all'>('basic');
  const [voicings, setVoicings] = useState<ChordVoicing[]>([]);

  const symbol = type === 'maj' ? root : `${root}${type}`;
  const chordMeta = Chord.get(symbol);

  useEffect(() => {
    let active = true;
    void theoryWorkerClient.generateVoicingsAsync(symbol, activeStrings).then((list) => {
      if (active) setVoicings(list);
    });
    return () => {
      active = false;
    };
  }, [symbol, activeStrings]);

  const oneFingerNeighbors = useMemo(() => {
    const first = voicings.at(0);
    if (!first) return [];
    return findOneFingerNeighbors(first.frets, activeStrings, symbol);
  }, [voicings, activeStrings, symbol]);
  // Группируем любимые аккорды по строям, а внутри каждого строя — по типу (мажорные, минорные, септаккорды, прочие)
  const favoritesByTuning = useMemo(() => {
    const tuningOrder: TuningId[] = Array.of('high-g', 'low-g', 'baritone', 'd-tuning', 'custom');
    const tuningLabels: Record<TuningId, string> = {
      'high-g': t('tuning_high_g'),
      'low-g': t('tuning_low_g'),
      baritone: t('tuning_baritone'),
      'd-tuning': t('tuning_d_tuning'),
      custom: t('tuning_custom'),
    };

    return tuningOrder
      .map((tId) => {
        const itemsInTuning = favorites.filter((f) => f.tuningId === tId);
        if (itemsInTuning.length === 0) return null;

        const subGroups: Array<{ title: string; items: FavoriteChordItem[] }> = Array.of(
          { title: t('chord_group_major'), items: [] },
          { title: t('chord_group_minor'), items: [] },
          { title: t('chord_group_seventh'), items: [] },
          { title: t('chord_group_other'), items: [] },
        );

        for (const fav of itemsInTuning) {
          const cat = classifyFavoriteGroup(fav.symbol);
          const idx = cat === 'major' ? 0 : cat === 'minor' ? 1 : cat === 'seventh' ? 2 : 3;
          subGroups.at(idx)?.items.push(fav);
        }

        const stringsForTuning = tId === 'custom' ? customStrings : getStandardTunings()[tId];

        return {
          tuningId: tId,
          tuningTitle: tuningLabels[tId],
          stringsForTuning,
          groups: subGroups.filter((g) => g.items.length > 0),
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [favorites, customStrings, t]);

  const chartList = chartScope === 'basic' ? BASIC_CHART_CHORDS : ALL_CHART_CHORDS;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-code text-sm font-bold text-accent-purple">
          {t('chords_title')}
          {subMode === 'library' && `: ${symbol}`}
        </h2>

        <div className="inline-flex flex-wrap rounded border border-border-subtle bg-bg-secondary p-0.5 font-code text-xs">
          <button
            type="button"
            onClick={() => setSubMode('library')}
            className={`px-3 py-1 rounded cursor-pointer ${
              subMode === 'library' ? 'bg-accent-purple text-bg-primary font-bold' : 'text-fg-muted'
            }`}
          >
            {t('chords_tab_library')}
          </button>
          <button
            type="button"
            onClick={() => setSubMode('chart')}
            className={`px-3 py-1 rounded cursor-pointer ${
              subMode === 'chart' ? 'bg-accent-purple text-bg-primary font-bold' : 'text-fg-muted'
            }`}
          >
            {t('chords_tab_chart')}
          </button>
          <button
            type="button"
            onClick={() => setSubMode('barre')}
            className={`px-3 py-1 rounded cursor-pointer ${
              subMode === 'barre' ? 'bg-accent-purple text-bg-primary font-bold' : 'text-fg-muted'
            }`}
          >
            {t('chords_tab_barre')}
          </button>
          <button
            type="button"
            onClick={() => setSubMode('magic')}
            className={`px-3 py-1 rounded cursor-pointer ${
              subMode === 'magic' ? 'bg-accent-purple text-bg-primary font-bold' : 'text-fg-muted'
            }`}
          >
            {t('chords_tab_magic')}
          </button>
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
                      title={describeIntervalLabel(iv, locale)}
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
              {CHORD_TYPES.map((ct) => {
                const isSelected = type === ct.id;
                return (
                  <button
                    key={ct.id}
                    type="button"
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

            {/* Соседние аккорды по 1 сдвинутому пальцу */}
            {oneFingerNeighbors.length > 0 && (
              <div className="pt-2 border-t border-border-subtle/60 flex flex-wrap items-center gap-2 font-code text-xs">
                <span className="text-fg-muted">{t('chords_one_finger_label')}:</span>
                {oneFingerNeighbors.map((nb) => (
                  <button
                    key={nb.symbol}
                    type="button"
                    onClick={() => {
                      const m = nb.symbol.match(/^([A-G][#b]?)(.*)$/);
                      setSelectedChord(m?.at(1) ?? 'C', m?.at(2) || 'maj');
                    }}
                    className="px-2 py-0.5 rounded border border-border-subtle bg-bg-primary text-accent-green hover:border-accent-green cursor-pointer"
                  >
                    {nb.symbol} ({nb.frets.join('')})
                  </button>
                ))}
              </div>
            )}
          </section>
          <div className="no-print grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {voicings.map((v, idx) => (
              <div
                key={`${v.frets.join('-')}-${idx}`}
                className="p-2.5 rounded border border-border-subtle bg-bg-secondary flex flex-col items-center gap-2"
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

                <button
                  type="button"
                  onClick={() =>
                    void ukuleleSynth.playChordVoicing(v.frets, activeStrings, 'down', 0.025)
                  }
                  className="w-full inline-flex items-center justify-center gap-1 py-1 rounded border border-border-subtle bg-bg-primary font-code text-[11px] text-accent-green hover:border-accent-green cursor-pointer"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>{v.frets.join(' ')}</span>
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {subMode === 'chart' && (
        <div className="no-print space-y-3">
          <div className="inline-flex rounded border border-border-subtle bg-bg-secondary p-0.5 font-code text-xs">
            <button
              type="button"
              onClick={() => setChartScope('basic')}
              className={`px-3 py-1 rounded cursor-pointer ${
                chartScope === 'basic'
                  ? 'bg-accent-cyan text-bg-primary font-bold'
                  : 'text-fg-muted'
              }`}
            >
              {t('chords_chart_basic')}
            </button>
            <button
              type="button"
              onClick={() => setChartScope('all')}
              className={`px-3 py-1 rounded cursor-pointer ${
                chartScope === 'all' ? 'bg-accent-cyan text-bg-primary font-bold' : 'text-fg-muted'
              }`}
            >
              {t('chords_chart_all')}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {chartList.map((ch) => {
              const firstVoicing = generateChordVoicings(ch, activeStrings, 6).at(0);
              if (!firstVoicing) return null;
              return (
                <div
                  key={ch}
                  className="p-2 rounded border border-border-subtle bg-bg-secondary flex justify-center"
                >
                  <ChordDiagramSvg
                    symbol={ch}
                    voicing={firstVoicing}
                    tuningStrings={activeStrings}
                    leftHanded={leftHanded}
                    compact
                    showLike
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subMode === 'barre' && (
        <BarreTrainerPanel tuningStrings={activeStrings} leftHanded={leftHanded} />
      )}

      {subMode === 'magic' && (
        <ChordMagicPanel tuningStrings={activeStrings} leftHanded={leftHanded} />
      )}

      {/* Сверхкомпактный блок "Любимые аккорды" с делением по строям и чёрно-белой печатью A4 по 7 в ряд */}
      <section className="p-3 rounded border border-border-subtle bg-bg-secondary space-y-4 print-bw-clean">
        <div className="no-print flex items-center justify-between">
          <h3 className="font-code text-xs font-bold text-accent-pink">
            {t('chords_favorites_title')}
          </h3>
          {favorites.length > 0 && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-cyan cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('chords_print_favorites')}</span>
            </button>
          )}
        </div>

        {favorites.length === 0 ? (
          <p className="no-print font-code text-xs text-fg-muted py-3">
            {t('chords_favorites_empty')}
          </p>
        ) : (
          <div className="space-y-4">
            {favoritesByTuning.map((tuningSection) => (
              <div key={tuningSection.tuningId} className="space-y-2.5">
                <div className="font-code text-xs font-bold text-accent-cyan border-b border-border-subtle pb-1">
                  {tuningSection.tuningTitle}
                </div>

                {tuningSection.groups.map((group) => (
                  <div key={`${tuningSection.tuningId}-${group.title}`} className="space-y-1.5">
                    <h4 className="font-code text-[11px] font-semibold text-fg-secondary">
                      {group.title}
                    </h4>
                    <div className="flex flex-wrap gap-1.5 print-grid-a4">
                      {group.items.map((fav) => {
                        const pressed = fav.frets.filter((f) => f > 0);
                        const maxF = pressed.length > 0 ? Math.max(...pressed) : 0;
                        const minF = pressed.length > 0 ? Math.min(...pressed) : 0;
                        const voicing: ChordVoicing = {
                          frets: fav.frets,
                          fingers: Array.of(0, 0, 0, 0) as unknown as readonly [
                            number,
                            number,
                            number,
                            number,
                          ],
                          baseFret: maxF <= 4 ? 1 : minF,
                          barreFret: null,
                          barreFromString: null,
                          barreToString: null,
                          score: 90,
                        };

                        return (
                          <ChordDiagramSvg
                            key={fav.id}
                            symbol={fav.symbol}
                            voicing={voicing}
                            tuningStrings={tuningSection.stringsForTuning}
                            overrideTuningId={fav.tuningId}
                            leftHanded={leftHanded}
                            ultraCompact
                            showLike
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
