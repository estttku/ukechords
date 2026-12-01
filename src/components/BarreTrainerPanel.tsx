import { Note } from '@tonaljs/tonal';
import { Volume2 } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { getNoteAtFret } from '../theory/fretboard-math';
import type { ChordVoicing } from '../types/music';
import { ChordDiagramSvg } from './ChordDiagramSvg';
import { type HighlightedFretNote, LongFretboardSvg } from './LongFretboardSvg';

interface BarreShapePreset {
  id: string;
  label: string;
  baseRoot: string;
  suffix: string;
  baseFrets: readonly [number, number, number, number];
  fingers: readonly [number, number, number, number];
  barreFrom: number;
  barreTo: number;
}

const MOVABLE_SHAPES: readonly BarreShapePreset[] = Array.of(
  {
    id: 'bb-major',
    label: 'A-Shape Major (3211)',
    baseRoot: 'Bb',
    suffix: '',
    baseFrets: Array.of(3, 2, 1, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(3, 2, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 2,
    barreTo: 3,
  },
  {
    id: 'bbm-minor',
    label: 'Am-Shape Minor (3111)',
    baseRoot: 'Bb',
    suffix: 'm',
    baseFrets: Array.of(3, 1, 1, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(3, 1, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 1,
    barreTo: 3,
  },
  {
    id: 'b7-dom',
    label: 'A7-Shape Dom7 (2311)',
    baseRoot: 'Bb',
    suffix: '7',
    baseFrets: Array.of(1, 2, 1, 1) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 2, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 3,
  },
  {
    id: 'cm7-full',
    label: 'Full Barre m7 (3333)',
    baseRoot: 'Cm',
    suffix: '7',
    baseFrets: Array.of(3, 3, 3, 3) as unknown as readonly [number, number, number, number],
    fingers: Array.of(1, 1, 1, 1) as unknown as readonly [number, number, number, number],
    barreFrom: 0,
    barreTo: 3,
  },
);

interface BarreTrainerPanelProps {
  tuningStrings: readonly [string, string, string, string];
  leftHanded: boolean;
}

export function BarreTrainerPanel({
  tuningStrings,
  leftHanded,
}: BarreTrainerPanelProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);
  const [shapeIdx, setShapeIdx] = useState(0);
  const [fretShift, setFretShift] = useState(0);

  const shape = MOVABLE_SHAPES.at(shapeIdx) ?? MOVABLE_SHAPES.at(0);
  const activeBaseFrets =
    shape?.baseFrets ??
    (Array.of(0, 0, 0, 0) as unknown as readonly [number, number, number, number]);
  const shiftedFrets = activeBaseFrets.map((f) => f + fretShift) as unknown as readonly [
    number,
    number,
    number,
    number,
  ];

  const baseMidi = Note.midi(`${(shape?.baseRoot ?? 'C').replace('m', '')}4`) ?? 60;
  const transposedRoot = Note.pitchClass(Note.fromMidi(baseMidi + fretShift));
  const rootChroma = Note.chroma(transposedRoot) ?? 0;

  const fretboardMarkers = useMemo<HighlightedFretNote[]>(() => {
    return shiftedFrets.map((fret, strIdx) => {
      const openNote = tuningStrings[strIdx] ?? 'C4';
      const pitchClass = Note.pitchClass(getNoteAtFret(openNote, fret, false));
      return {
        stringIndex: strIdx,
        fret,
        label: pitchClass,
        isRoot: Note.chroma(pitchClass) === rootChroma,
      };
    });
  }, [shiftedFrets, tuningStrings, rootChroma]);

  if (!shape) {
    return null;
  }

  const minFret = Math.min(...shiftedFrets);
  const fullSymbol = `${transposedRoot}${shape.suffix}`;

  const voicing: ChordVoicing = {
    frets: shiftedFrets,
    fingers: shape.fingers,
    baseFret: Math.max(...shiftedFrets) <= 4 ? 1 : minFret,
    barreFret: minFret,
    barreFromString: shape.barreFrom,
    barreToString: shape.barreTo,
    score: 95,
  };

  return (
    <div className="no-print p-4 rounded border border-border-subtle bg-bg-secondary space-y-4">
      <div className="flex flex-wrap gap-2">
        {MOVABLE_SHAPES.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setShapeIdx(idx)}
            className={`px-3 py-1.5 rounded border font-code text-xs cursor-pointer ${
              shapeIdx === idx
                ? 'border-accent-purple bg-accent-purple text-bg-primary font-bold'
                : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-purple'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="space-y-1.5 font-code text-xs">
        <span className="text-fg-muted block">{t('barre_pick_fret')}</span>
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1 bg-bg-primary p-1.5 rounded border border-border-subtle">
          {Array.from({ length: 10 }, (_, idx) => {
            const isSelected = fretShift === idx;
            const previewRoot = Note.pitchClass(Note.fromMidi(baseMidi + idx));
            const previewSymbol = `${previewRoot}${shape.suffix}`;
            const activeBarFret = 1 + idx;
            return (
              <button
                key={`fret-btn-${idx}`}
                type="button"
                onClick={() => {
                  setFretShift(idx);
                  const nextFrets = shape.baseFrets.map((f) => f + idx) as unknown as readonly [
                    number,
                    number,
                    number,
                    number,
                  ];
                  void ukuleleSynth.playChordVoicing(nextFrets, tuningStrings, 'down', 0.025);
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
                <span className="text-[11px] font-bold">{previewSymbol}</span>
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
        <ChordDiagramSvg
          symbol={fullSymbol}
          voicing={voicing}
          tuningStrings={tuningStrings}
          leftHanded={leftHanded}
          showLike
          showExportSvg
        />

        <div className="space-y-2 font-code text-xs">
          <div className="text-accent-cyan font-bold text-base">{fullSymbol}</div>
          <div className="text-fg-muted">
            {t('magic_frets_label')}: {shiftedFrets.join(' - ')}
          </div>
          <button
            type="button"
            onClick={() =>
              void ukuleleSynth.playChordVoicing(shiftedFrets, tuningStrings, 'down', 0.025)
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
