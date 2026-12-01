import { Chord, Note, Scale } from '@tonaljs/tonal';
import { Play } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { type HighlightedFretNote, LongFretboardSvg } from '../components/LongFretboardSvg';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { describeIntervalLabel } from '../theory/chord-substitutions';
import {
  getChromaticRoots,
  getNoteAtFret,
  getNoteMidiCached,
  midiToFrequency,
} from '../theory/fretboard-math';
import { getStandardTunings } from '../utils/preset-toml';

const SCALE_OPTIONS = Array.of(
  'major',
  'minor',
  'harmonic minor',
  'melodic minor',
  'dorian',
  'phrygian',
  'lydian',
  'mixolydian',
  'major pentatonic',
  'minor pentatonic',
  'blues',
);

const ARPEGGIO_OPTIONS = Array.of('maj', 'm', '7', 'maj7', 'm7', 'dim', 'aug', 'm7b5');

const OVERLAY_CHORDS = Array.of('', 'C', 'Am', 'F', 'G7', 'Dm7', 'Em7', 'Cmaj7', 'Am7', 'D7', 'E7');

const FRET_BOXES = Array.of(
  { id: 'all', label: '0–12', min: 0, max: 12 },
  { id: 'box1', label: 'Box 1–4', min: 1, max: 4 },
  { id: 'box2', label: 'Box 5–8', min: 5, max: 8 },
  { id: 'box3', label: 'Box 9–12', min: 9, max: 12 },
);

export function ScalesView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);

  const activeStrings = useMemo(
    () => (tuningId === 'custom' ? customStrings : getStandardTunings()[tuningId]),
    [tuningId, customStrings],
  );

  const { t } = createTranslator(locale);

  const [mode, setMode] = useState<'scale' | 'arpeggio'>('scale');
  const [root, setRoot] = useState('C');
  const [scaleName, setScaleName] = useState('major');
  const [arpType, setArpType] = useState('maj7');
  const [showDegrees, setShowDegrees] = useState(false);
  const [boxId, setBoxId] = useState('all');
  const [overlayChord, setOverlayChord] = useState('');

  const activeBox = FRET_BOXES.find((b) => b.id === boxId) ?? FRET_BOXES.at(0);

  const { notesList, intervalsList, highlighted } = useMemo(() => {
    const rawNotes =
      mode === 'scale'
        ? Scale.get(`${root} ${scaleName}`).notes
        : Chord.get(arpType === 'maj' ? root : `${root}${arpType}`).notes;

    const rawIntervals =
      mode === 'scale'
        ? Scale.get(`${root} ${scaleName}`).intervals
        : Chord.get(arpType === 'maj' ? root : `${root}${arpType}`).intervals;

    const overlayChromas = new Set<number>();
    if (overlayChord) {
      for (const n of Chord.get(overlayChord).notes) {
        const ch = Note.chroma(n);
        if (ch !== undefined) overlayChromas.add(ch);
      }
    }

    const chromaToDegree = new Map<number, string>();
    rawNotes.forEach((n, idx) => {
      const ch = Note.chroma(n);
      if (ch !== undefined) {
        chromaToDegree.set(ch, rawIntervals.at(idx) ?? '');
      }
    });

    const rootChroma = Note.chroma(root) ?? 0;
    const minFret = activeBox?.min ?? 0;
    const maxFret = activeBox?.max ?? 12;
    const markers: HighlightedFretNote[] = [];

    for (let s = 0; s < 4; s += 1) {
      const openNote = activeStrings[s] ?? 'C4';
      for (let fret = minFret; fret <= maxFret; fret += 1) {
        const fullNote = getNoteAtFret(openNote, fret, root.includes('b'));
        const pitchClass = Note.pitchClass(fullNote);
        const ch = Note.chroma(pitchClass);
        if (ch !== undefined && chromaToDegree.has(ch)) {
          const baseLabel = showDegrees ? (chromaToDegree.get(ch) ?? pitchClass) : pitchClass;
          const isOverlayHit = overlayChromas.has(ch);
          markers.push({
            stringIndex: s,
            fret,
            label: isOverlayHit ? `[${baseLabel}]` : baseLabel,
            isRoot: ch === rootChroma || isOverlayHit,
          });
        }
      }
    }

    return { notesList: rawNotes, intervalsList: rawIntervals, highlighted: markers };
  }, [mode, root, scaleName, arpType, showDegrees, activeStrings, activeBox, overlayChord]);
  const handlePlayAscending = async (): Promise<void> => {
    const baseMidi = getNoteMidiCached(`${root}4`);
    const semitones =
      mode === 'scale'
        ? Scale.get(`${root} ${scaleName}`).intervals.map(
            (iv) => Note.midi(Note.transpose(`${root}4`, iv)) ?? baseMidi,
          )
        : Chord.get(arpType === 'maj' ? root : `${root}${arpType}`).intervals.map(
            (iv) => Note.midi(Note.transpose(`${root}4`, iv)) ?? baseMidi,
          );

    const sequence = Array.of(...semitones, baseMidi + 12);
    for (const midi of sequence) {
      await ukuleleSynth.playFrequency(midiToFrequency(midi), 0, 0.3);
      await new Promise((resolve) => window.setTimeout(resolve, 260));
    }
  };

  return (
    <div className="space-y-5">
      <section className="p-4 rounded border border-border-subtle bg-bg-secondary space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-code text-sm font-bold text-accent-purple">{t('scales_title')}</h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5 font-code text-xs">
              <button
                type="button"
                onClick={() => setMode('scale')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  mode === 'scale' ? 'bg-accent-purple text-bg-primary font-bold' : 'text-fg-muted'
                }`}
              >
                {t('scales_mode_scale')}
              </button>
              <button
                type="button"
                onClick={() => setMode('arpeggio')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  mode === 'arpeggio'
                    ? 'bg-accent-purple text-bg-primary font-bold'
                    : 'text-fg-muted'
                }`}
              >
                {t('scales_mode_arpeggio')}
              </button>
            </div>

            <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5 font-code text-xs">
              {FRET_BOXES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBoxId(b.id)}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    boxId === b.id ? 'bg-accent-orange text-bg-primary font-bold' : 'text-fg-muted'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowDegrees(!showDegrees)}
              data-tip={t('scales_toggle_degrees_hint')}
              className="px-2.5 py-1.5 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-accent-cyan cursor-pointer"
            >
              {showDegrees ? '1P / 3M / 5P' : 'C / D / E'}
            </button>

            <button
              type="button"
              onClick={() => void handlePlayAscending()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-accent-green text-bg-primary font-code text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{t('scales_play_up')}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {getChromaticRoots().map((item) => {
            const active = root === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoot(item.id)}
                className={`px-2.5 py-1 rounded border font-code text-xs cursor-pointer ${
                  active
                    ? 'bg-accent-orange text-bg-primary border-accent-orange font-bold'
                    : 'bg-bg-primary border-border-subtle text-fg-primary hover:border-accent-orange'
                }`}
              >
                {item.flat ? `${item.sharp}/${item.flat}` : item.sharp}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(mode === 'scale' ? SCALE_OPTIONS : ARPEGGIO_OPTIONS).map((opt) => {
            const active = (mode === 'scale' ? scaleName : arpType) === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => (mode === 'scale' ? setScaleName(opt) : setArpType(opt))}
                className={`px-2.5 py-1 rounded border font-code text-xs cursor-pointer ${
                  active
                    ? 'bg-accent-cyan text-bg-primary border-accent-cyan font-bold'
                    : 'bg-bg-primary border-border-subtle text-fg-secondary hover:border-accent-cyan'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 font-code text-xs text-fg-muted">
          <div className="flex flex-wrap gap-4">
            <span>
              {t('chords_notes')}:{' '}
              <strong className="text-fg-primary">{notesList.join(' · ')}</strong>
            </span>
            <span className="flex flex-wrap items-center gap-1">
              <span>{t('chords_intervals')}:</span>
              {intervalsList.map((iv, idx) => (
                <span key={`${iv}-${idx}`} className="inline-flex items-center">
                  <strong
                    data-tip={describeIntervalLabel(iv, locale)}
                    className="text-accent-pink underline decoration-dotted cursor-help"
                  >
                    {iv}
                  </strong>
                  {idx < intervalsList.length - 1 && <span className="mx-1">·</span>}
                </span>
              ))}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 bg-bg-primary border border-border-subtle rounded px-2 py-1">
            <span>{t('scales_overlay_chord')}:</span>
            <select
              value={overlayChord}
              onChange={(e) => setOverlayChord(e.target.value)}
              className="bg-bg-primary text-accent-orange font-bold outline-none cursor-pointer"
            >
              {OVERLAY_CHORDS.map((ch) => (
                <option key={ch || 'none'} value={ch} className="bg-bg-secondary text-fg-primary">
                  {ch || t('scales_overlay_none')}
                </option>
              ))}
            </select>
          </div>
        </div>

        <LongFretboardSvg
          tuningStrings={activeStrings}
          fretCount={12}
          leftHanded={leftHanded}
          highlightedNotes={highlighted}
        />
      </section>
    </div>
  );
}
