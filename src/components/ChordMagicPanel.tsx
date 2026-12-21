import { Note } from '@tonaljs/tonal';
import { Volume2 } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import {
  buildMagicChordInstance,
  CHORD_MAGIC_PATTERNS,
  type MagicPatternDefinition,
} from '../theory/chord-magic-data';
import { findMagicShapesForChord } from '../theory/chord-magic-lookup';
import { getChromaticRoots, getNoteAtFret } from '../theory/fretboard-math';
import { ChordDiagramSvg } from './ChordDiagramSvg';
import { type HighlightedFretNote, LongFretboardSvg } from './LongFretboardSvg';
import { VoicingBadgesLine } from './VoicingBadgesLine';

interface ChordMagicPanelProps {
  tuningStrings: readonly [string, string, string, string];
  leftHanded: boolean;
}

const LOOKUP_QUALITIES: ReadonlyArray<{
  id: MagicPatternDefinition['quality'];
  label: string;
}> = Array.of(
  { id: 'maj', label: 'Major' },
  { id: 'm', label: 'm' },
  { id: '7', label: '7' },
  { id: 'dim7', label: 'dim7' },
);

/**
 * Отображает подвижные формы Chord Magic и поиск позиций для выбранного аккорда.
 */
export function ChordMagicPanel({ tuningStrings, leftHanded }: ChordMagicPanelProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);
  const initialFirstMatch = findMagicShapesForChord('C', 'maj', tuningStrings, 10).at(0);
  const [selectedPatternId, setSelectedPatternId] = useState<string>(
    () => initialFirstMatch?.pattern.id ?? 'c-maj',
  );
  const [shiftFrets, setShiftFrets] = useState<number>(() => initialFirstMatch?.shiftFrets ?? 0);
  const [lookupRoot, setLookupRoot] = useState<string>('C');
  const [lookupQuality, setLookupQuality] = useState<MagicPatternDefinition['quality']>('maj');

  const pattern =
    CHORD_MAGIC_PATTERNS.find((p) => p.id === selectedPatternId) ?? CHORD_MAGIC_PATTERNS.at(0);
  const instance = pattern ? buildMagicChordInstance(pattern, shiftFrets, tuningStrings) : null;
  const anchorIdx = pattern?.anchorStringIndex ?? 0;

  // Все позиции выбранного аккорда, получаемые сдвигом базовых форм
  const targetMatches = useMemo(
    () => findMagicShapesForChord(lookupRoot, lookupQuality, tuningStrings, 10),
    [lookupRoot, lookupQuality, tuningStrings],
  );

  /**
   * Сменяет целевой аккорд и сразу применяет его первую доступную позицию на грифе.
   */
  const handleSelectLookupChord = (
    nextRoot: string,
    nextQuality: MagicPatternDefinition['quality'],
  ): void => {
    setLookupRoot(nextRoot);
    setLookupQuality(nextQuality);
    const firstMatch = findMagicShapesForChord(nextRoot, nextQuality, tuningStrings, 10).at(0);
    if (firstMatch) {
      setSelectedPatternId(firstMatch.pattern.id);
      setShiftFrets(firstMatch.shiftFrets);
    }
  };

  const fretboardMarkers = useMemo<HighlightedFretNote[]>(() => {
    if (!instance) return [];
    return instance.voicing.frets.map((fret, strIdx) => {
      const openNote = tuningStrings[strIdx] ?? 'C4';
      const pitchClass = Note.pitchClass(getNoteAtFret(openNote, fret, false));
      return {
        stringIndex: strIdx,
        fret,
        label: pitchClass,
        isRoot: strIdx === anchorIdx,
      };
    });
  }, [instance, tuningStrings, anchorIdx]);

  if (!pattern || !instance) {
    return null;
  }

  const anchorStringNote = tuningStrings[pattern.anchorStringIndex] ?? 'G4';

  return (
    <div className="no-print p-4 rounded border border-border-subtle bg-bg-secondary space-y-4 font-code text-xs">
      <div className="p-3 rounded border border-accent-purple/30 bg-bg-primary text-fg-secondary leading-relaxed">
        {t('magic_principle_text')}
      </div>

      {/* Подбор всех позиций конкретного аккорда кнопками */}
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
          {LOOKUP_QUALITIES.map((q) => {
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
              const isCurrent = match.pattern.id === pattern.id && match.shiftFrets === shiftFrets;
              const stringNumber = 4 - match.pattern.anchorStringIndex;
              const buttonLabel = `${stringNumber} ${t('magic_string_word')} (${match.pattern.anchorStringName}) ${t('magic_fret_word')} ${match.anchorFret}`;

              return (
                <button
                  key={`${match.pattern.id}-${match.shiftFrets}`}
                  type="button"
                  onClick={() => {
                    setSelectedPatternId(match.pattern.id);
                    setShiftFrets(match.shiftFrets);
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

      {/* Выбор базовой формы по столбцам струн: 1-я, 2-я, 3-я, 4-я */}
      <div className="space-y-2">
        <div className="text-fg-muted">{t('magic_pick_anchor_label')}:</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 items-start">
          {Array.of(3 as const, 2 as const, 1 as const, 0 as const).map((anchorIdxCol) => {
            const colPatterns = CHORD_MAGIC_PATTERNS.filter(
              (pat) => pat.anchorStringIndex === anchorIdxCol,
            );
            return (
              <div key={`magic-col-${anchorIdxCol}`} className="flex flex-col gap-2">
                {colPatterns.map((pat) => {
                  const isSelected = pat.id === pattern.id;
                  const stringNumber = 4 - pat.anchorStringIndex;
                  return (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => {
                        setSelectedPatternId(pat.id);
                        setShiftFrets(0);
                      }}
                      className={`p-2.5 rounded border text-left cursor-pointer ${
                        isSelected
                          ? 'border-accent-purple bg-accent-purple/15 text-fg-primary font-bold'
                          : 'border-border-subtle bg-bg-primary text-fg-secondary hover:border-accent-purple'
                      }`}
                    >
                      <span className="text-accent-orange">
                        {stringNumber} ({pat.anchorStringName}-{t('magic_string_word')}):
                      </span>{' '}
                      <span>{pat.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Кликабельная полоса ладов 0..9 */}
      <div className="space-y-2">
        <div className="text-fg-muted">{t('magic_pick_fret_label')}:</div>
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 bg-bg-primary p-2 rounded border border-border-subtle">
          {Array.from({ length: 10 }, (_, idx) => {
            const preview = buildMagicChordInstance(pattern, idx, tuningStrings);
            const isCurrent = shiftFrets === idx;
            const previewRoot = preview.symbol.replace(/(?:dim7|m|7)$/, '') || 'C';
            return (
              <button
                key={`magic-fret-${idx}`}
                type="button"
                onClick={() => {
                  setShiftFrets(idx);
                  setLookupRoot(previewRoot);
                  setLookupQuality(pattern.quality);
                  void ukuleleSynth.playChordVoicing(
                    preview.voicing.frets,
                    tuningStrings,
                    'down',
                    0.025,
                  );
                }}
                className={`py-2 px-1 rounded border flex flex-col items-center cursor-pointer ${
                  isCurrent
                    ? 'border-accent-green bg-accent-green text-bg-primary font-bold'
                    : 'border-border-subtle bg-bg-secondary text-fg-primary hover:border-accent-green'
                }`}
              >
                <span className="text-[10px] opacity-80">
                  {t('magic_fret_word')} {preview.anchorFret}
                </span>
                <span className="text-xs font-bold">{preview.symbol}</span>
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

      <div className="flex flex-wrap items-center gap-6 pt-1">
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
          <div className="text-base font-bold text-accent-cyan">{instance.symbol}</div>
          <div className="text-fg-secondary">
            {t('magic_root_label')}:{' '}
            <strong className="text-accent-orange">{anchorStringNote}</strong> (
            <strong className="text-accent-green">
              {t('magic_fret_word')} {instance.anchorFret}
            </strong>
            )
          </div>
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
