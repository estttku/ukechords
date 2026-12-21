import { Chord, Note, Scale } from '@tonaljs/tonal';
import { ArrowDown, ArrowUp, ArrowUpDown, Play, Plus, Repeat, Square, Trash2 } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { CustomScaleForm } from '../components/CustomScaleForm';
import { type HighlightedFretNote, LongFretboardSvg } from '../components/LongFretboardSvg';
import { MetronomeControl } from '../components/MetronomeControl';
import { ModuleGuideBanner } from '../components/ModuleGuideBanner';
import { type DropdownOptionItem, SearchableDropdown } from '../components/SearchableDropdown';
import { getScaleDescriptionTooltip } from '../data/scale-descriptions';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { describeChordFullName, describeIntervalLabel } from '../theory/chord-substitutions';
import { getChromaticRoots, getNoteAtFret, midiToFrequency } from '../theory/fretboard-math';
import {
  buildFretboardPlaybackSegments,
  resolveBoxRangeForFret,
  resolveScaleOrArpeggioNotes,
} from '../theory/scale-playback';
import { resolveTuningStrings } from '../utils/preset-toml';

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

const ALL_TONAL_SCALE_NAMES: readonly string[] = Array.from(Scale.names()).sort((a, b) =>
  a.localeCompare(b),
);

const ARPEGGIO_OPTIONS = Array.of('maj', 'm', '7', 'maj7', 'm7', 'dim', 'aug', 'm7b5');

const OVERLAY_CHORDS = Array.of('', 'C', 'Am', 'F', 'G7', 'Dm7', 'Em7', 'Cmaj7', 'Am7', 'D7', 'E7');

const FRET_BOXES = Array.of(
  { id: 'all', label: '0–15', min: 0, max: 15 },
  { id: 'box1', label: 'Box 1–4', min: 0, max: 4 },
  { id: 'box2', label: 'Box 5–8', min: 5, max: 8 },
  { id: 'box3', label: 'Box 9–15', min: 9, max: 15 },
);

/**
 * Отображает интерактивный тренажёр и справочник гамм, ладов и арпеджио по всему грифу.
 */
export function ScalesView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const customTunings = useAppStore((s) => s.customTunings);
  const customScales = useAppStore((s) => s.customScales);
  const removeCustomScale = useAppStore((s) => s.removeCustomScale);
  const root = useAppStore((s) => s.selectedScaleRoot);
  const scaleName = useAppStore((s) => s.selectedScaleName);
  const setSelectedScale = useAppStore((s) => s.setSelectedScale);
  const collapsedScalesGuide = useAppStore((s) => s.collapsedScalesGuide);
  const toggleScalesGuide = useAppStore((s) => s.toggleScalesGuide);

  const activeStrings = useMemo(
    () => resolveTuningStrings(tuningId, customStrings, customTunings),
    [tuningId, customStrings, customTunings],
  );

  const { t } = createTranslator(locale);

  const [mode, setMode] = useState<'scale' | 'arpeggio'>('scale');
  const [arpType, setArpType] = useState('maj7');
  const [showDegrees, setShowDegrees] = useState(false);
  const [boxId, setBoxId] = useState('all');
  const [overlayChord, setOverlayChord] = useState('');
  const [showCustomScaleForm, setShowCustomScaleForm] = useState(false);
  const [playingPos, setPlayingPos] = useState<{ stringIndex: number; fret: number } | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playDirection, setPlayDirection] = useState<'alt' | 'up' | 'down'>('alt');
  const [playSpeedBpm, setPlaySpeedBpm] = useState(110);
  const [loopPlayback, setLoopPlayback] = useState(true);
  const [metroSound, setMetroSound] = useState(false);
  const [metroVisual, setMetroVisual] = useState(true);
  const [metroSubBeat, setMetroSubBeat] = useState(0);
  const metroSoundRef = useRef(metroSound);

  useEffect(() => {
    metroSoundRef.current = metroSound;
  }, [metroSound]);

  const activeCustomScale = useMemo(
    () => customScales.find((cs) => cs.id === scaleName),
    [customScales, scaleName],
  );

  const playSessionRef = useRef<number>(0);
  const playbackParamsRef = useRef({
    mode,
    root,
    scaleName,
    arpType,
    boxId,
    activeStrings,
    customScales,
    playDirection,
    playSpeedBpm,
    loopPlayback,
  });

  useEffect(() => {
    playbackParamsRef.current = {
      mode,
      root,
      scaleName,
      arpType,
      boxId,
      activeStrings,
      customScales,
      playDirection,
      playSpeedBpm,
      loopPlayback,
    };
  }, [
    mode,
    root,
    scaleName,
    arpType,
    boxId,
    activeStrings,
    customScales,
    playDirection,
    playSpeedBpm,
    loopPlayback,
  ]);

  const stopPlayback = (): void => {
    playSessionRef.current += 1;
    ukuleleSynth.stopAllScheduled();
    setIsPlaying(false);
    setPlayingPos(null);
  };

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, []);

  const displayedScaleOptions = useMemo(() => {
    if (activeCustomScale || SCALE_OPTIONS.includes(scaleName)) {
      return SCALE_OPTIONS;
    }
    return Array.of(...SCALE_OPTIONS, scaleName);
  }, [scaleName, activeCustomScale]);

  const activeBox = FRET_BOXES.find((b) => b.id === boxId) ?? FRET_BOXES.at(0);

  const { notesList, intervalsList, highlighted } = useMemo(() => {
    const resolved = resolveScaleOrArpeggioNotes({
      mode,
      root,
      scaleName,
      arpType,
      customScale: activeCustomScale,
    });

    const overlayChromas = new Set<number>();
    if (overlayChord) {
      for (const n of Chord.get(overlayChord).notes) {
        const ch = Note.chroma(n);
        if (ch !== undefined) overlayChromas.add(ch);
      }
    }

    const chromaToDegree = new Map<number, string>();
    const chromaToScaleNote = new Map<number, string>();
    resolved.notes.forEach((n, idx) => {
      const ch = Note.chroma(n);
      if (ch !== undefined) {
        chromaToDegree.set(ch, resolved.intervals.at(idx) ?? '');
        chromaToScaleNote.set(ch, Note.pitchClass(n) || n);
      }
    });

    const rootChroma = Note.chroma(root) ?? 0;
    const minFret = activeBox?.min ?? 0;
    const maxFret = activeBox?.max ?? 15;

    const playingChroma =
      playingPos !== null
        ? Note.chroma(
            Note.pitchClass(
              getNoteAtFret(
                activeStrings.at(playingPos.stringIndex) ?? 'C4',
                playingPos.fret,
                false,
              ),
            ),
          )
        : undefined;
    const activePlayBoxRange =
      playingPos !== null
        ? boxId === 'all'
          ? resolveBoxRangeForFret(playingPos.fret)
          : { min: minFret, max: maxFret }
        : null;

    const markers: HighlightedFretNote[] = [];

    for (let s = 0; s < 4; s += 1) {
      const openNote = activeStrings.at(s) ?? 'C4';
      for (let fret = minFret; fret <= maxFret; fret += 1) {
        const fullNote = getNoteAtFret(openNote, fret, root.includes('b'));
        const fallbackPitchClass = Note.pitchClass(fullNote);
        const ch = Note.chroma(fallbackPitchClass);
        if (ch !== undefined && chromaToDegree.has(ch)) {
          const displayNote = chromaToScaleNote.get(ch) ?? fallbackPitchClass;
          const baseLabel = showDegrees ? (chromaToDegree.get(ch) ?? displayNote) : displayNote;
          const isOverlayHit = mode === 'scale' && overlayChromas.has(ch);
          const isCurrentHit =
            playingPos !== null && playingPos.stringIndex === s && playingPos.fret === fret;
          const isSamePitchInBox =
            !isCurrentHit &&
            playingChroma !== undefined &&
            ch === playingChroma &&
            activePlayBoxRange !== null &&
            fret >= activePlayBoxRange.min &&
            fret <= activePlayBoxRange.max;

          markers.push({
            stringIndex: s,
            fret,
            label: isOverlayHit && !showDegrees ? `[${baseLabel}]` : baseLabel,
            isRoot: ch === rootChroma || isOverlayHit,
            isOverlayTarget: isOverlayHit,
            isPlaying: isCurrentHit,
            isSamePitchInBox,
          });
        }
      }
    }

    return { notesList: resolved.notes, intervalsList: resolved.intervals, highlighted: markers };
  }, [
    mode,
    root,
    scaleName,
    arpType,
    activeCustomScale,
    showDegrees,
    activeStrings,
    activeBox,
    overlayChord,
    playingPos,
  ]);
  const cyclePlayDirection = (): void => {
    setPlayDirection((prev) => (prev === 'alt' ? 'up' : prev === 'up' ? 'down' : 'alt'));
  };

  const handleTogglePlay = async (): Promise<void> => {
    if (isPlaying) {
      stopPlayback();
      return;
    }

    const sessionId = playSessionRef.current + 1;
    playSessionRef.current = sessionId;
    setIsPlaying(true);

    let lastStepKey = '';
    let stepCounter = 0;

    do {
      const startSnap = playbackParamsRef.current;
      const startBoxId = startSnap.boxId;

      const buildSegmentsForCurrentState = () => {
        const cur = playbackParamsRef.current;
        const customMatch = cur.customScales.find((cs) => cs.id === cur.scaleName);
        const resolved = resolveScaleOrArpeggioNotes({
          mode: cur.mode,
          root: cur.root,
          scaleName: cur.scaleName,
          arpType: cur.arpType,
          customScale: customMatch,
        });

        const allowedChromas = new Set<number>();
        for (const n of resolved.notes) {
          const ch = Note.chroma(n);
          if (ch !== undefined) allowedChromas.add(ch);
        }

        const boxMeta = FRET_BOXES.find((b) => b.id === cur.boxId) ?? FRET_BOXES.at(0);
        return buildFretboardPlaybackSegments({
          boxId: cur.boxId,
          minFret: boxMeta?.min ?? 0,
          maxFret: boxMeta?.max ?? 15,
          allowedChromas,
          tuningStrings: cur.activeStrings,
          direction: cur.playDirection,
        });
      };

      const initialSegments = buildSegmentsForCurrentState();

      for (let segIdx = 0; segIdx < initialSegments.length; segIdx += 1) {
        if (playSessionRef.current !== sessionId) return;

        // Если пользователь переключил бокс во время игры, после окончания текущего бокса сразу переходим на новый
        if (segIdx > 0 && playbackParamsRef.current.boxId !== startBoxId) {
          break;
        }

        const freshSegments = buildSegmentsForCurrentState();
        let steps = freshSegments.at(segIdx) ?? initialSegments.at(segIdx) ?? [];

        // Избегаем двойного удара по крайней ноте при развороте направления или стыке циклов
        if (steps.length > 1 && lastStepKey) {
          const first = steps.at(0);
          if (first && `${first.stringIndex}:${first.fret}` === lastStepKey) {
            steps = steps.slice(1);
          }
        }

        for (const step of steps) {
          if (playSessionRef.current !== sessionId) return;
          lastStepKey = `${step.stringIndex}:${step.fret}`;

          const subBeat = stepCounter % 8;
          setMetroSubBeat(subBeat);
          if (metroSoundRef.current && subBeat % 2 === 0) {
            void ukuleleSynth.playMetronomeClick(subBeat === 0, 0);
          }
          stepCounter += 1;

          setPlayingPos({ stringIndex: step.stringIndex, fret: step.fret });
          await ukuleleSynth.playFrequency(midiToFrequency(step.midi), 0, 0.3);
          const currentSpeed = playbackParamsRef.current.playSpeedBpm;
          const stepDelayMs = Math.round((60 / Math.max(10, currentSpeed)) * 500);
          await new Promise((resolve) => window.setTimeout(resolve, stepDelayMs));
        }
      }
    } while (playbackParamsRef.current.loopPlayback && playSessionRef.current === sessionId);

    if (playSessionRef.current === sessionId) {
      setIsPlaying(false);
      setPlayingPos(null);
    }
  };

  const allDropdownOptions = useMemo<DropdownOptionItem[]>(() => {
    const userOpts: DropdownOptionItem[] = customScales.map((cs) => ({
      value: cs.id,
      label: `★ ${cs.name} (${cs.intervals.join(' ')})`,
      tooltip: cs.description?.trim() || undefined,
    }));

    const baseNames =
      activeCustomScale || ALL_TONAL_SCALE_NAMES.includes(scaleName)
        ? ALL_TONAL_SCALE_NAMES
        : Array.of(scaleName, ...ALL_TONAL_SCALE_NAMES);

    const builtInOpts: DropdownOptionItem[] = baseNames.map((name) => ({
      value: name,
      label: name,
      tooltip: getScaleDescriptionTooltip(name, locale),
    }));

    return Array.of(...userOpts, ...builtInOpts);
  }, [customScales, activeCustomScale, scaleName, locale]);

  const selectedScaleTooltip = activeCustomScale
    ? activeCustomScale.description?.trim() || undefined
    : getScaleDescriptionTooltip(scaleName, locale);

  const directionTooltip =
    playDirection === 'alt'
      ? t('scales_dir_alt_tip')
      : playDirection === 'up'
        ? t('scales_dir_up_tip')
        : t('scales_dir_down_tip');

  return (
    <div className="space-y-5">
      <ModuleGuideBanner
        title={t('scales_guide_title')}
        body={t('scales_guide_body')}
        collapsed={collapsedScalesGuide}
        onToggle={toggleScalesGuide}
        accentClass="purple"
      />

      <section className="p-4 rounded border border-border-subtle bg-bg-secondary space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-code text-sm font-bold text-accent-purple">{t('scales_title')}</h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5 font-code text-xs">
              <button
                type="button"
                data-tip={t('scales_mode_scale_tip')}
                onClick={() => setMode('scale')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  mode === 'scale' ? 'bg-accent-purple text-bg-primary font-bold' : 'text-fg-muted'
                }`}
              >
                {t('scales_mode_scale')}
              </button>
              <button
                type="button"
                data-tip={t('scales_mode_arpeggio_tip')}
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

            <div className="inline-flex flex-wrap items-center gap-1.5 bg-bg-primary border border-border-subtle rounded p-1 font-code text-xs">
              <button
                type="button"
                onClick={() => void handleTogglePlay()}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded font-bold cursor-pointer ${
                  isPlaying
                    ? 'bg-accent-red text-bg-primary'
                    : 'bg-accent-green text-bg-primary hover:opacity-90'
                }`}
              >
                {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? t('jam_stop') : t('scales_play_btn')}</span>
              </button>

              <button
                type="button"
                data-tip={directionTooltip}
                onClick={cyclePlayDirection}
                className="p-1.5 rounded border border-border-subtle bg-bg-tertiary text-accent-cyan hover:border-accent-cyan cursor-pointer"
              >
                {playDirection === 'alt' ? (
                  <ArrowUpDown className="w-3.5 h-3.5" />
                ) : playDirection === 'up' ? (
                  <ArrowUp className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDown className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                data-tip={t('scales_loop_tip')}
                onClick={() => setLoopPlayback((v) => !v)}
                className={`inline-flex items-center justify-center p-1.5 rounded border cursor-pointer ${
                  loopPlayback
                    ? 'border-accent-orange bg-accent-orange/15 text-accent-orange font-bold'
                    : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-orange'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>

              <div className="inline-flex items-center gap-1 px-1.5">
                <span className="text-fg-muted text-[11px]">{t('scales_speed_label')}:</span>
                <input
                  type="range"
                  min={10}
                  max={200}
                  step={5}
                  value={playSpeedBpm}
                  onChange={(e) => setPlaySpeedBpm(Number(e.target.value))}
                  className="w-16 accent-accent-green cursor-pointer"
                />
                <span className="text-accent-green font-bold w-7 text-center">{playSpeedBpm}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {getChromaticRoots().map((item) => {
              const active = root === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedScale(item.id, scaleName)}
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

          <MetronomeControl
            soundEnabled={metroSound}
            visualEnabled={metroVisual}
            isPlaying={isPlaying}
            subBeatIndex={metroSubBeat}
            onToggleSound={() => setMetroSound((v) => !v)}
            onToggleVisual={() => setMetroVisual((v) => !v)}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(mode === 'scale' ? displayedScaleOptions : ARPEGGIO_OPTIONS).map((opt) => {
            const active = (mode === 'scale' ? scaleName : arpType) === opt;
            const tipText =
              mode === 'scale'
                ? getScaleDescriptionTooltip(opt, locale)
                : describeChordFullName(opt === 'maj' ? root : `${root}${opt}`, locale);
            return (
              <button
                key={opt}
                type="button"
                data-tip={tipText}
                onClick={() => (mode === 'scale' ? setSelectedScale(root, opt) : setArpType(opt))}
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

          {mode === 'scale' &&
            customScales.map((cs) => {
              const active = scaleName === cs.id;
              return (
                <button
                  key={cs.id}
                  type="button"
                  data-tip={cs.description?.trim() || undefined}
                  onClick={() => setSelectedScale(root, cs.id)}
                  className={`px-2.5 py-1 rounded border font-code text-xs cursor-pointer ${
                    active
                      ? 'bg-accent-purple text-bg-primary border-accent-purple font-bold'
                      : 'bg-bg-primary border-accent-purple/40 text-accent-purple hover:border-accent-purple'
                  }`}
                >
                  ★ {cs.name}
                </button>
              );
            })}
        </div>

        {mode === 'scale' && (
          <div className="space-y-2 font-code text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-fg-muted">{t('scales_all_scales_label')}:</span>
                <SearchableDropdown
                  options={allDropdownOptions}
                  value={scaleName}
                  onChange={(nextScale) => setSelectedScale(root, nextScale)}
                  searchPlaceholder={t('dropdown_search_placeholder')}
                  triggerClassName="w-[260px]"
                  menuWidthClassName="w-80"
                  maxHeightClassName="max-h-72"
                  triggerTooltip={selectedScaleTooltip}
                />
                {activeCustomScale && (
                  <button
                    type="button"
                    onClick={() => {
                      removeCustomScale(activeCustomScale.id);
                      setSelectedScale(root, 'major');
                    }}
                    title="Удалить"
                    className="p-1.5 rounded border border-border-subtle bg-bg-tertiary text-fg-muted hover:text-accent-red cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowCustomScaleForm((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary text-accent-purple hover:border-accent-purple cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('scales_custom_add_btn')}</span>
              </button>
            </div>

            {showCustomScaleForm && (
              <CustomScaleForm
                onSaved={(newId) => {
                  setSelectedScale(root, newId);
                  setShowCustomScaleForm(false);
                }}
              />
            )}
          </div>
        )}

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

          {mode === 'scale' && (
            <div
              data-tip={t('scales_overlay_tip')}
              className="inline-flex items-center gap-1.5 bg-bg-primary border border-border-subtle rounded px-2 py-1 cursor-help"
            >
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
          )}
        </div>

        <LongFretboardSvg
          tuningStrings={activeStrings}
          fretCount={15}
          leftHanded={leftHanded}
          highlightedNotes={highlighted}
        />
      </section>
    </div>
  );
}
