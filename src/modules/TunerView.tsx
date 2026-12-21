import { CheckCircle2, Cpu, Mic, MicOff, Volume2 } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { detectPitchMPM, type PitchDetectionResult } from '../audio/pitch-detector';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { screenWakeLock } from '../audio/wake-lock';
import { AiTranscriptionPanel } from '../components/AiTranscriptionPanel';
import { PianoKeyboardSvg } from '../components/PianoKeyboardSvg';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { getNoteMidiCached, midiToFrequency } from '../theory/fretboard-math';
import type { TuningId } from '../types/music';
import { resolveTuningStrings } from '../utils/preset-toml';

export function TunerView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const tuningId = useAppStore((s) => s.tuningId);
  const setTuningId = useAppStore((s) => s.setTuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const customTunings = useAppStore((s) => s.customTunings);
  const editingCustomTuningId = useAppStore((s) => s.editingCustomTuningId);

  const activeStrings = useMemo(
    () => resolveTuningStrings(tuningId, customStrings, customTunings),
    [tuningId, customStrings, customTunings],
  );

  const { t } = createTranslator(locale);

  const noiseThreshold = useAppStore((s) => s.noiseThreshold);
  const setNoiseThreshold = useAppStore((s) => s.setNoiseThreshold);
  const [subTab, setSubTab] = useState<'tuner' | 'ai'>('tuner');
  const [isListening, setIsListening] = useState(false);
  const [noiseGate, setNoiseGate] = useState(true);
  // -1 означает автоматический режим по всем струнам; 0..3 — прицельная настройка выбранной струны
  const [targetStringIdx, setTargetStringIdx] = useState<number>(-1);
  const [pitch, setPitch] = useState<PitchDetectionResult | null>(null);
  const [smoothCents, setSmoothCents] = useState(0);
  const [stablePianoNote, setStablePianoNote] = useState<string | null>(null);
  const [signalLevel, setSignalLevel] = useState(0);
  const [tunedStrings, setTunedStrings] = useState<boolean[]>(Array.of(false, false, false, false));
  const [errorText, setErrorText] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const greenHoldFramesRef = useRef<number>(0);
  const emaCentsRef = useRef<number>(0);
  const noteHoldCounterRef = useRef<{ note: string; count: number }>({ note: '', count: 0 });
  const noiseGateRef = useRef<boolean>(noiseGate);
  const noiseThresholdRef = useRef<number>(noiseThreshold);

  useEffect(() => {
    noiseGateRef.current = noiseGate;
  }, [noiseGate]);

  useEffect(() => {
    noiseThresholdRef.current = noiseThreshold;
  }, [noiseThreshold]);

  const stopTuner = (): void => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    void screenWakeLock.release();
    setIsListening(false);
    setPitch(null);
    setStablePianoNote(null);
    setSignalLevel(0);
  };

  useEffect(() => {
    return () => {
      stopTuner();
    };
  }, []);

  const startTuner = async (): Promise<void> => {
    setErrorText(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: noiseGateRef.current,
          autoGainControl: false,
        },
      });

      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      setIsListening(true);
      void screenWakeLock.request();

      const buffer = new Float32Array(analyser.fftSize);

      const updateLoop = (): void => {
        analyser.getFloatTimeDomainData(buffer);

        let sumSq = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const v = buffer[i] ?? 0;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        const meterPercent = Math.min(100, Math.round((Math.max(0, rms) / 0.65) ** 0.55 * 100));
        setSignalLevel(meterPercent);

        const minRmsGate = noiseGateRef.current
          ? 0.01 + noiseThresholdRef.current ** 2 * 0.006
          : 0.008;
        const detected = rms >= minRmsGate ? detectPitchMPM(buffer, ctx.sampleRate) : null;

        if (detected) {
          emaCentsRef.current = emaCentsRef.current * 0.78 + detected.centsOff * 0.22;
          setSmoothCents(Math.round(emaCentsRef.current));
          setPitch(detected);

          // Усреднение активной клавиши фортепьяно (смена только после 6 устойчивых кадров)
          if (noteHoldCounterRef.current.note === detected.noteName) {
            noteHoldCounterRef.current.count += 1;
            if (noteHoldCounterRef.current.count >= 6) {
              setStablePianoNote(detected.noteName);
            }
          } else {
            noteHoldCounterRef.current = { note: detected.noteName, count: 1 };
          }

          if (Math.abs(emaCentsRef.current) <= 6) {
            greenHoldFramesRef.current += 1;
            if (greenHoldFramesRef.current >= 24) {
              const matchedIdx = activeStrings.indexOf(detected.noteName);
              if (matchedIdx >= 0) {
                setTunedStrings((prev) => {
                  const copy = Array.from(prev);
                  copy[matchedIdx] = true;
                  return copy;
                });
              }
            }
          } else {
            greenHoldFramesRef.current = 0;
          }
        } else {
          setPitch(null);
          greenHoldFramesRef.current = 0;
        }

        rafRef.current = requestAnimationFrame(updateLoop);
      };

      rafRef.current = requestAnimationFrame(updateLoop);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Microphone access denied');
      stopTuner();
    }
  };
  // Если выбрана конкретная струна radio-кнопкой, считаем отклонение относительно неё
  const effectiveCents = useMemo(() => {
    if (!pitch) return 0;
    if (targetStringIdx < 0) return smoothCents;
    const targetNote = activeStrings[targetStringIdx] ?? 'C4';
    const targetMidi = getNoteMidiCached(targetNote);
    const exactMidi = 69 + 12 * Math.log2(pitch.frequency / 440);
    return Math.round((exactMidi - targetMidi) * 100);
  }, [pitch, targetStringIdx, smoothCents, activeStrings]);

  const detectedStringIndex = useMemo(() => {
    if (targetStringIdx >= 0) return targetStringIdx;
    if (!pitch) return -1;
    let bestIdx = -1;
    let bestDiff = Number.POSITIVE_INFINITY;
    activeStrings.forEach((strNote, idx) => {
      const targetFreq = midiToFrequency(getNoteMidiCached(strNote));
      const diff = Math.abs(targetFreq - pitch.frequency);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = idx;
      }
    });
    return bestDiff < 65 ? bestIdx : -1;
  }, [pitch, activeStrings, targetStringIdx]);

  const centsClamped = Math.max(-50, Math.min(50, effectiveCents));
  const isInTune = pitch !== null && Math.abs(effectiveCents) <= 6;
  const gateRms = 0.01 + noiseThreshold ** 2 * 0.006;
  const gateThresholdPercent = Math.min(
    98,
    Math.max(4, Math.round((gateRms / 0.65) ** 0.55 * 100)),
  );
  const isAboveGate = !noiseGate || signalLevel >= gateThresholdPercent;

  const pianoTargetNotes = useMemo(() => {
    if (targetStringIdx >= 0) {
      const single = activeStrings[targetStringIdx];
      return single ? Array.of(single) : [];
    }
    return Array.from(activeStrings);
  }, [targetStringIdx, activeStrings]);

  const switchSubTab = (nextTab: 'tuner' | 'ai'): void => {
    if (nextTab === 'ai' && isListening) {
      stopTuner();
    }
    setSubTab(nextTab);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <section className="p-4 sm:p-6 rounded border border-border-subtle bg-bg-secondary space-y-5">
        <div className="border-b border-border-subtle pb-3">
          <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5 font-code text-xs">
            <button
              type="button"
              onClick={() => switchSubTab('tuner')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded cursor-pointer ${
                subTab === 'tuner'
                  ? 'bg-accent-purple text-bg-primary font-bold'
                  : 'text-fg-muted hover:text-fg-primary'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>{t('tools_tab_tuner')}</span>
            </button>
            <button
              type="button"
              onClick={() => switchSubTab('ai')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded cursor-pointer ${
                subTab === 'ai'
                  ? 'bg-accent-purple text-bg-primary font-bold'
                  : 'text-fg-muted hover:text-fg-primary'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>{t('tools_tab_ai')}</span>
            </button>
          </div>
        </div>

        {subTab === 'ai' ? (
          <AiTranscriptionPanel />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                aria-label={t('setting_tuning')}
                title={t('setting_tuning')}
                value={tuningId}
                onChange={(e) => {
                  setTuningId(e.target.value as TuningId);
                  setTunedStrings(Array.of(false, false, false, false));
                }}
                className="px-2.5 py-1.5 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-accent-cyan outline-none cursor-pointer"
              >
                <option value="high-g" className="bg-bg-secondary text-fg-primary">
                  {t('tuning_high_g')}
                </option>
                <option value="low-g" className="bg-bg-secondary text-fg-primary">
                  {t('tuning_low_g')}
                </option>
                <option value="baritone" className="bg-bg-secondary text-fg-primary">
                  {t('tuning_baritone')}
                </option>
                <option value="d-tuning" className="bg-bg-secondary text-fg-primary">
                  {t('tuning_d_tuning')}
                </option>
                {customTunings.map((ct) => {
                  const notesStr = ct.strings.join('-');
                  const displayLabel = ct.name === notesStr ? notesStr : `${ct.name} (${notesStr})`;
                  return (
                    <option
                      key={ct.id}
                      value={`custom:${ct.id}`}
                      className="bg-bg-secondary text-accent-green"
                    >
                      ★ {displayLabel}
                    </option>
                  );
                })}
                {tuningId === 'custom' &&
                  (() => {
                    const notesStr = activeStrings.join('-');
                    const editingItem = editingCustomTuningId
                      ? customTunings.find((ct) => ct.id === editingCustomTuningId)
                      : undefined;
                    const label =
                      editingItem && editingItem.name !== editingItem.strings.join('-')
                        ? `${editingItem.name} (${notesStr})`
                        : notesStr;
                    return (
                      <option value="custom" className="bg-bg-secondary text-accent-orange">
                        ★ {label}
                      </option>
                    );
                  })()}
              </select>

              <button
                type="button"
                onClick={() => (isListening ? stopTuner() : void startTuner())}
                className={`min-w-[168px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded font-code text-xs font-bold cursor-pointer ${
                  isListening
                    ? 'bg-accent-red text-bg-primary'
                    : 'bg-accent-green text-bg-primary hover:opacity-90'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{isListening ? t('tuner_stop') : t('tuner_start')}</span>
              </button>
            </div>

            {/* Горизонтальные radio-кнопки прицельной настройки струны */}
            <div className="flex flex-wrap items-center gap-2 font-code text-xs">
              <button
                type="button"
                onClick={() => setTargetStringIdx(-1)}
                className={`px-3 py-1.5 rounded border cursor-pointer ${
                  targetStringIdx === -1
                    ? 'border-accent-purple bg-accent-purple text-bg-primary font-bold'
                    : 'border-border-subtle bg-bg-primary text-fg-secondary hover:border-accent-purple'
                }`}
              >
                {t('tuner_all_strings')}
              </button>

              {activeStrings.map((noteName, idx) => {
                const isSelected = targetStringIdx === idx;
                return (
                  <button
                    key={`radio-str-${idx}`}
                    type="button"
                    onClick={() => {
                      setTargetStringIdx(idx);
                      void ukuleleSynth.playFrequency(
                        midiToFrequency(getNoteMidiCached(noteName)),
                        0,
                        0.35,
                      );
                    }}
                    className={`px-3 py-1.5 rounded border cursor-pointer ${
                      isSelected
                        ? 'border-accent-cyan bg-accent-cyan text-bg-primary font-bold'
                        : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-cyan'
                    }`}
                  >
                    {t('tuner_string_word')} {4 - idx}: {noteName}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 rounded border border-border-subtle bg-bg-primary font-code text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-fg-secondary">
                  <span>{t('tuner_noise_gate')}:</span>
                  <input
                    type="checkbox"
                    checked={noiseGate}
                    onChange={(e) => setNoiseGate(e.target.checked)}
                    className="accent-accent-purple cursor-pointer"
                  />
                </label>

                <div className="inline-flex items-center gap-2">
                  <span className={noiseGate ? 'text-fg-secondary' : 'text-fg-muted opacity-50'}>
                    {t('tuner_noise_threshold')}:
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={noiseThreshold}
                    disabled={!noiseGate}
                    onChange={(e) => setNoiseThreshold(Number(e.target.value))}
                    className="w-24 accent-accent-purple cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] text-fg-muted">MIC IN:</span>
                <div className="relative w-28 h-2.5 rounded bg-bg-tertiary border border-border-subtle/70 overflow-hidden">
                  <div
                    style={{ width: `${signalLevel}%` }}
                    className={`h-full transition-all duration-75 ${
                      isAboveGate ? 'bg-accent-green' : 'bg-accent-cyan/50'
                    }`}
                  />
                  {noiseGate && (
                    <div
                      style={{ left: `${gateThresholdPercent}%` }}
                      title={`${t('tuner_noise_threshold')}: ${noiseThreshold}/10`}
                      className="absolute top-0 bottom-0 z-10 w-0.5 bg-accent-orange shadow-[0_0_3px_rgba(0,0,0,0.9)] -translate-x-1/2 pointer-events-none"
                    />
                  )}
                </div>
              </div>
            </div>

            {errorText && (
              <div className="p-2.5 rounded border border-accent-red/50 bg-accent-red/10 font-code text-xs text-accent-red">
                {errorText}
              </div>
            )}

            <div className="p-6 rounded border border-border-subtle bg-bg-primary flex flex-col items-center">
              <div className="h-5 font-code text-xs text-accent-orange mb-1">
                {detectedStringIndex >= 0
                  ? `${t('tuner_detected_string')}: #${4 - detectedStringIndex} (${activeStrings.at(detectedStringIndex)})`
                  : ''}
              </div>

              <div
                className={`font-code text-5xl font-bold tracking-tight ${
                  isInTune ? 'text-accent-green' : pitch ? 'text-accent-cyan' : 'text-fg-muted'
                }`}
              >
                {pitch ? pitch.noteName : '--'}
              </div>

              <div className="font-code text-xs text-fg-muted mt-1 h-4">
                {pitch
                  ? `${pitch.frequency.toFixed(1)} Hz (${effectiveCents > 0 ? `+${effectiveCents}` : effectiveCents} cents)`
                  : '440.0 Hz'}
              </div>

              <div className="w-full max-w-md mt-6">
                <div className="flex justify-between font-code text-[10px] text-fg-muted mb-1">
                  <span>-50♭</span>
                  <span className={isInTune ? 'text-accent-green font-bold' : ''}>
                    {isInTune ? `[ ${t('tuner_in_tune')} ]` : '0'}
                  </span>
                  <span>+50♯</span>
                </div>
                <div className="relative h-3.5 rounded bg-bg-tertiary border border-border-subtle overflow-hidden">
                  <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-accent-green -translate-x-1/2" />
                  {pitch && (
                    <div
                      style={{ left: `${50 + centsClamped}%` }}
                      className={`absolute top-0 bottom-0 w-3 -translate-x-1/2 rounded-sm transition-all duration-100 ${
                        isInTune ? 'bg-accent-green' : 'bg-accent-orange'
                      }`}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Фортепьянная клавиатура: целевые ноты строя (голубой), активная клавиша и живой кружок частоты */}
            <div className="space-y-1">
              <PianoKeyboardSvg
                startOctave={3}
                octaveCount={3}
                targetNotes={pianoTargetNotes}
                activeNote={stablePianoNote}
                liveExactMidi={pitch ? 69 + 12 * Math.log2(pitch.frequency / 440) : null}
              />
            </div>

            <div className="space-y-2">
              <p className="font-code text-[11px] text-fg-muted">{t('tuner_hint_tone')}:</p>
              <div className="grid grid-cols-4 gap-2.5">
                {activeStrings.map((noteName, idx) => {
                  const isMatched = detectedStringIndex === idx;
                  const isChecked = tunedStrings.at(idx) ?? false;

                  return (
                    <button
                      key={`${noteName}-${idx}`}
                      type="button"
                      onClick={() => {
                        const midi = getNoteMidiCached(noteName);
                        void ukuleleSynth.playFrequency(midiToFrequency(midi), 0, 0.35);
                      }}
                      title={t('tuner_hint_tone')}
                      className={`p-3 rounded border flex flex-col items-center gap-1 cursor-pointer ${
                        isMatched
                          ? 'border-accent-green bg-accent-green/15'
                          : 'border-border-subtle bg-bg-primary hover:border-accent-cyan'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between font-code text-[10px] text-fg-muted">
                        <span>
                          {t('tuner_string_word')} {4 - idx}
                        </span>
                        {isChecked && <CheckCircle2 className="w-3.5 h-3.5 text-accent-green" />}
                      </div>
                      <span className="font-code text-base font-bold text-fg-primary">
                        {noteName}
                      </span>
                      <Volume2 className="w-3.5 h-3.5 text-accent-cyan" />
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
