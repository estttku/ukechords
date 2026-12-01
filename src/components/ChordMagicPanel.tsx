import { Note } from '@tonaljs/tonal';
import { Volume2 } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { buildMagicChordInstance, CHORD_MAGIC_PATTERNS } from '../theory/chord-magic-data';
import { getNoteAtFret } from '../theory/fretboard-math';
import { ChordDiagramSvg } from './ChordDiagramSvg';
import { type HighlightedFretNote, LongFretboardSvg } from './LongFretboardSvg';

interface ChordMagicPanelProps {
  tuningStrings: readonly [string, string, string, string];
  leftHanded: boolean;
}

export function ChordMagicPanel({ tuningStrings, leftHanded }: ChordMagicPanelProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);
  const [selectedPatternId, setSelectedPatternId] = useState<string>('g-maj');
  const [shiftFrets, setShiftFrets] = useState<number>(0);

  const pattern =
    CHORD_MAGIC_PATTERNS.find((p) => p.id === selectedPatternId) ?? CHORD_MAGIC_PATTERNS.at(0);
  const instance = pattern ? buildMagicChordInstance(pattern, shiftFrets, tuningStrings) : null;
  const anchorIdx = pattern?.anchorStringIndex ?? 0;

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

      {/* Выбор базовой формы */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {CHORD_MAGIC_PATTERNS.map((pat) => {
          const isSelected = pat.id === pattern.id;
          return (
            <button
              key={pat.id}
              type="button"
              onClick={() => {
                setSelectedPatternId(pat.id);
                setShiftFrets(0);
              }}
              className={`p-2 rounded border text-left cursor-pointer ${
                isSelected
                  ? 'border-accent-purple bg-accent-purple/15 text-fg-primary font-bold'
                  : 'border-border-subtle bg-bg-primary text-fg-secondary hover:border-accent-purple'
              }`}
            >
              <div className="text-[10px] text-accent-orange">
                {t('magic_anchor_label')}: {pat.anchorStringName}-{t('magic_string_word')} (#
                {4 - pat.anchorStringIndex})
              </div>
              <div className="truncate mt-0.5">{pat.label}</div>
            </button>
          );
        })}
      </div>

      {/* Кликабельная полоса ладов 0..9 */}
      <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 bg-bg-primary p-2 rounded border border-border-subtle">
        {Array.from({ length: 10 }, (_, idx) => {
          const preview = buildMagicChordInstance(pattern, idx, tuningStrings);
          const isCurrent = shiftFrets === idx;
          return (
            <button
              key={`magic-fret-${idx}`}
              type="button"
              onClick={() => {
                setShiftFrets(idx);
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

      {/* Нередактируемый горизонтальный гриф, отображающий текущую форму вдоль всего грифа */}
      <LongFretboardSvg
        tuningStrings={tuningStrings}
        fretCount={12}
        leftHanded={leftHanded}
        highlightedNotes={fretboardMarkers}
      />

      <div className="flex flex-wrap items-center gap-6 pt-1">
        <ChordDiagramSvg
          symbol={instance.symbol}
          voicing={instance.voicing}
          tuningStrings={tuningStrings}
          leftHanded={leftHanded}
          showLike
          showExportSvg
        />

        <div className="space-y-2">
          <div className="text-base font-bold text-accent-cyan">{instance.symbol}</div>
          <div className="text-fg-secondary">
            {t('magic_root_label')}:{' '}
            <strong className="text-accent-orange">{anchorStringNote}</strong> →{' '}
            <strong className="text-accent-green">
              {t('magic_fret_word')} {instance.anchorFret}
            </strong>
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
