import { Note } from '@tonaljs/tonal';
import { Volume2 } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import {
  buildBarreInstance,
  findBarrePositionsForChord,
  MOVABLE_BARRE_SHAPES,
  type MovableBarrePreset,
} from '../theory/barre-lookup';
import { getChromaticRoots, getNoteAtFret } from '../theory/fretboard-math';
import { ChordDiagramSvg } from './ChordDiagramSvg';
import { type HighlightedFretNote, LongFretboardSvg } from './LongFretboardSvg';
import { VoicingBadgesLine } from './VoicingBadgesLine';

interface BarreTrainerPanelProps {
  tuningStrings: readonly [string, string, string, string];
  leftHanded: boolean;
}

const BARRE_LOOKUP_QUALITIES: ReadonlyArray<{
  id: MovableBarrePreset['quality'];
  label: string;
}> = Array.of(
  { id: 'maj', label: 'Major' },
  { id: 'm', label: 'm' },
  { id: '7', label: '7' },
  { id: 'm7', label: 'm7' },
);

/**
 * Отображает подвижные формы баррэ с подбором позиций по выбранному аккорду, опорной струне и грифу.
 */
export function BarreTrainerPanel({
  tuningStrings,
  leftHanded,
}: BarreTrainerPanelProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  const initialMatch = findBarrePositionsForChord('C', 'maj', tuningStrings, 11).at(0);
  const [shapeIdx, setShapeIdx] = useState<number>(() => initialMatch?.shapeIndex ?? 0);
  const [fretShift, setFretShift] = useState<number>(() => initialMatch?.fretShift ?? 2);
  const [lookupRoot, setLookupRoot] = useState<string>('C');
  const [lookupQuality, setLookupQuality] = useState<MovableBarrePreset['quality']>('maj');

  const shape = MOVABLE_BARRE_SHAPES.at(shapeIdx) ?? MOVABLE_BARRE_SHAPES.at(0);
  const activeBaseFrets =
    shape?.baseFrets ??
    (Array.of(0, 0, 0, 0) as unknown as readonly [number, number, number, number]);

  const targetMatches = useMemo(
    () => findBarrePositionsForChord(lookupRoot, lookupQuality, tuningStrings, 11),
    [lookupRoot, lookupQuality, tuningStrings],
  );

  const handleSelectLookupChord = (
    nextRoot: string,
    nextQuality: MovableBarrePreset['quality'],
  ): void => {
    setLookupRoot(nextRoot);
    setLookupQuality(nextQuality);
    const firstMatch = findBarrePositionsForChord(nextRoot, nextQuality, tuningStrings, 11).at(0);
    if (firstMatch) {
      setShapeIdx(firstMatch.shapeIndex);
      setFretShift(firstMatch.fretShift);
    }
  };

  const instance = useMemo(
    () => (shape ? buildBarreInstance(shape, fretShift, tuningStrings) : null),
    [shape, fretShift, tuningStrings],
  );

  const rootChroma = instance ? (Note.chroma(instance.symbol.replace(/(?:m7|m|7)$/, '')) ?? 0) : 0;

  const fretboardMarkers = useMemo<HighlightedFretNote[]>(() => {
    if (!instance || !shape) return [];
    return instance.voicing.frets.map((fret, strIdx) => {
      const openNote = tuningStrings[strIdx] ?? 'C4';
      const pitchClass = Note.pitchClass(getNoteAtFret(openNote, fret, false));
      return {
        stringIndex: strIdx,
        fret,
        label: pitchClass,
        isRoot: strIdx === shape.anchorStringIndex || Note.chroma(pitchClass) === rootChroma,
      };
    });
  }, [instance, shape, tuningStrings, rootChroma]);

  if (!shape || !instance) {
    return null;
  }

  const baseBarreFret = Math.min(...activeBaseFrets);

  return (
    <div className="no-print p-4 rounded border border-border-subtle bg-bg-secondary space-y-4 font-code text-xs">
      {/* Подбор всех позиций баррэ по выбранному аккорду */}
      <div className="p-3 rounded border border-border-subtle bg-bg-primary space-y-2.5">
        <div className="text-fg-muted">{t('magic_find_chord_label')}:</div>

        <div className="flex flex-wrap gap-1.5">
          {getChromaticRoots().map((item) => {
            const isSelected =
              lookupRoot === item.id || (item.flat !== null && lookupRoot === item.flat);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectLookupChord(item.id, lookupQuality)}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  isSelected
                    ? 'bg-accent-cyan text-bg-primary border-accent-cyan font-bold'
                    : 'bg-bg-secondary border-border-subtle text-fg-primary hover:border-accent-cyan'
                }`}
              >
                {item.flat ? `${item.sharp}/${item.flat}` : item.sharp}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {BARRE_LOOKUP_QUALITIES.map((q) => {
            const isSelected = lookupQuality === q.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => handleSelectLookupChord(lookupRoot, q.id)}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  isSelected
                    ? 'bg-accent-purple text-bg-primary border-accent-purple font-bold'
                    : 'bg-bg-secondary border-border-subtle text-fg-secondary hover:border-accent-purple'
                }`}
              >
                {q.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="text-fg-muted">{t('magic_pick_position_label')}:</div>
          <div className="flex flex-wrap gap-1.5">
            {targetMatches.map((match) => {
              const isCurrent = match.shapeIndex === shapeIdx && match.fretShift === fretShift;
              const stringNum = 4 - match.preset.anchorStringIndex;
              const buttonLabel = `${match.preset.label} (${stringNum} ${t('magic_string_word')}) · ${t('magic_fret_word')} ${match.barreFret}`;
              return (
                <button
                  key={`${match.preset.id}-${match.fretShift}`}
                  type="button"
                  onClick={() => {
                    setShapeIdx(match.shapeIndex);
                    setFretShift(match.fretShift);
                    void ukuleleSynth.playChordVoicing(
                      match.voicing.frets,
                      tuningStrings,
                      'down',
                      0.025,
                    );
                  }}
                  className={`px-2.5 py-1 rounded border cursor-pointer ${
                    isCurrent
                      ? 'border-accent-cyan bg-accent-cyan text-bg-primary font-bold'
                      : 'border-border-subtle bg-bg-secondary text-fg-primary hover:border-accent-cyan'
                  }`}
                >
                  {buttonLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Выбор базовой формы баррэ по опорной струне (как в «Формах аккордов») */}
      <div className="space-y-2">
        <div className="text-fg-muted">{t('magic_pick_anchor_label')}:</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {MOVABLE_BARRE_SHAPES.map((item, idx) => {
            const stringNumber = 4 - item.anchorStringIndex;
            const isSelected = shapeIdx === idx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setShapeIdx(idx);
                  setFretShift(0);
                  const inst = buildBarreInstance(item, 0, tuningStrings);
                  const nextRoot = inst.symbol.replace(/(?:m7|m|7)$/, '') || 'C';
                  setLookupRoot(nextRoot);
                  setLookupQuality(item.quality);
                }}
                className={`p-2.5 rounded border text-left cursor-pointer ${
                  isSelected
                    ? 'border-accent-purple bg-accent-purple/15 text-fg-primary font-bold'
                    : 'border-border-subtle bg-bg-primary text-fg-secondary hover:border-accent-purple'
                }`}
              >
                <span className="text-accent-orange">
                  {stringNumber} ({item.anchorStringName}-{t('magic_string_word')}):
                </span>{' '}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Полоса сдвига по ладам с синхронизацией выбранного аккорда */}
      <div className="space-y-1.5">
        <span className="text-fg-muted block">{t('barre_pick_fret')}</span>
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1 bg-bg-primary p-1.5 rounded border border-border-subtle">
          {Array.from({ length: 12 }, (_, idx) => {
            const isSelected = fretShift === idx;
            const preview = buildBarreInstance(shape, idx, tuningStrings);
            const activeBarFret = baseBarreFret + idx;
            const previewRoot = preview.symbol.replace(/(?:m7|m|7)$/, '') || 'C';
            return (
              <button
                key={`fret-btn-${idx}`}
                type="button"
                onClick={() => {
                  setFretShift(idx);
                  setLookupRoot(previewRoot);
                  setLookupQuality(shape.quality);
                  void ukuleleSynth.playChordVoicing(
                    preview.voicing.frets,
                    tuningStrings,
                    'down',
                    0.025,
                  );
                }}
                className={`py-2 px-1 rounded border flex flex-col items-center cursor-pointer ${
                  isSelected
                    ? 'border-accent-cyan bg-accent-cyan text-bg-primary font-bold'
                    : 'border-border-subtle bg-bg-secondary text-fg-secondary hover:border-accent-cyan'
                }`}
              >
                <span className="text-[10px] opacity-80">
                  {t('magic_fret_word')} {activeBarFret}
                </span>
                <span className="text-[11px] font-bold">{preview.symbol}</span>
              </button>
            );
          })}
        </div>
      </div>

      <LongFretboardSvg
        tuningStrings={tuningStrings}
        fretCount={12}
        leftHanded={leftHanded}
        highlightedNotes={fretboardMarkers}
      />

      <div className="flex flex-wrap items-center gap-6">
        <div className="flex flex-col items-center gap-1.5">
          <ChordDiagramSvg
            symbol={instance.symbol}
            voicing={instance.voicing}
            tuningStrings={tuningStrings}
            leftHanded={leftHanded}
            showLike
            showExportSvg
          />
          <VoicingBadgesLine
            symbol={instance.symbol}
            frets={instance.voicing.frets}
            tuningStrings={tuningStrings}
            t={t}
          />
        </div>

        <div className="space-y-2">
          <div className="text-accent-cyan font-bold text-base">{instance.symbol}</div>
          <div className="text-fg-muted">
            {t('magic_frets_label')}: {instance.voicing.frets.join(' - ')}
          </div>
          <button
            type="button"
            onClick={() =>
              void ukuleleSynth.playChordVoicing(
                instance.voicing.frets,
                tuningStrings,
                'down',
                0.025,
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-accent-green/40 bg-accent-green/10 text-accent-green hover:bg-accent-green/20 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{t('chords_play')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
