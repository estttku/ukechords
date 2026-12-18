import { Note } from '@tonaljs/tonal';
import {
  CheckCircle2,
  Cpu,
  Download,
  FileAudio,
  HelpCircle,
  Loader2,
  Play,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import { type ChangeEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { buildTranscribedResultName } from '../audio/ai-filename';
import { DEFAULT_POST_PROCESS_SETTINGS, type PostProcessSettings } from '../audio/ai-postprocess';
import {
  buildPreviewAndMidiFromCache,
  type CachedNeuralSession,
  getStoredNeuralSession,
  type PreviewAnalysisResult,
  storeNeuralSessionInMemory,
} from '../audio/ai-preview-engine';
import { AiTaskCancelledError, AiTranscriptionController } from '../audio/ai-task-control';
import { type TranscriptionOptions, transcribeDecodedAudioToMidi } from '../audio/ai-transcriber';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import type { AiMidiGenerationItem } from '../types/music';
import { aiWorkerClient } from '../workers/ai-worker-client';
import { AiGenerationHistory, triggerMidiDownload } from './AiGenerationHistory';
import { AiScorePreviewBox, PREVIEW_BARS_PER_PAGE } from './AiScorePreviewBox';
import { AiTranscriptionGuide } from './AiTranscriptionGuide';
import { AudioTrimmerWave, formatSecondsTag } from './AudioTrimmerWave';

const KEY_OPTIONS = Array.of(
  'C major',
  'A minor',
  'G major',
  'E minor',
  'D major',
  'B minor',
  'A major',
  'F# minor',
  'E major',
  'C# minor',
  'F major',
  'D minor',
  'Bb major',
  'G minor',
  'Eb major',
  'C minor',
);

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

/**
 * Строит сигнатуру параметров нейросети (без настроек постобработки и транспонирования).
 */
function buildNeuralOnlySignature(
  file: File | null,
  startSec: number,
  endSec: number,
  removeCenterVocal: boolean,
  vocalCancelDepth: number,
  channelMode: TranscriptionOptions['channelMode'],
  instrumentPreset: TranscriptionOptions['instrumentPreset'],
  onset: number,
  frame: number,
  minLen: number,
): string {
  if (!file) return '';
  const vcTag = removeCenterVocal ? `vc${vocalCancelDepth.toFixed(2)}` : 'vc0';
  return `${file.name}:${file.size}:${file.lastModified}|${startSec.toFixed(1)}-${endSec.toFixed(1)}|${vcTag}|${channelMode}|${instrumentPreset}|${onset}|${frame}|${minLen}`;
}

/**
 * Основная панель ИИ-транскрибации аудио в MIDI с живым нотным превью на 4 такта и автотранспонированием.
 */
export function AiTranscriptionPanel(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const addAiGeneration = useAppStore((s) => s.addAiGeneration);
  const dismissedAiPpTip = useAppStore((s) => s.dismissedAiPpTip);
  const dismissAiPpTip = useAppStore((s) => s.dismissAiPpTip);
  const dismissedAiPreviewHint = useAppStore((s) => s.dismissedAiPreviewHint);
  const dismissAiPreviewHint = useAppStore((s) => s.dismissAiPreviewHint);
  const { t } = createTranslator(locale);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [decodedBuffer, setDecodedBuffer] = useState<AudioBuffer | null>(null);
  const [isDecodingMedia, setIsDecodingMedia] = useState(false);
  const [trimStartSec, setTrimStartSec] = useState(0);
  const [trimEndSec, setTrimEndSec] = useState(0);

  const [removeCenterVocal, setRemoveCenterVocal] = useState(false);
  const [vocalCancelDepth, setVocalCancelDepth] = useState(1.0);
  const [channelMode, setChannelMode] = useState<TranscriptionOptions['channelMode']>('mono');
  const [instrumentPreset, setInstrumentPreset] =
    useState<TranscriptionOptions['instrumentPreset']>('guitar');
  const [onsetThreshold, setOnsetThreshold] = useState(0.55);
  const [frameThreshold, setFrameThreshold] = useState(0.45);
  const [minNoteDurationMs, setMinNoteDurationMs] = useState(80);
  const [postProcess, setPostProcess] = useState<PostProcessSettings>(
    DEFAULT_POST_PROCESS_SETTINGS,
  );
  const [bpmText, setBpmText] = useState<string>('120');

  const [autoTranspose, setAutoTranspose] = useState(true);
  const [manualTranspose, setManualTranspose] = useState(0);
  const [neuralSession, setNeuralSession] = useState<CachedNeuralSession | null>(() =>
    getStoredNeuralSession(),
  );
  const [previewPageStartBar, setPreviewPageStartBar] = useState(0);
  const [ppCommitTick, setPpCommitTick] = useState(0);

  const [hidePpTipSession, setHidePpTipSession] = useState(false);
  const [neverShowPpTip, setNeverShowPpTip] = useState(false);
  const [hidePreviewHintSession, setHidePreviewHintSession] = useState(false);
  const [neverShowPreviewHint, setNeverShowPreviewHint] = useState(false);

  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribeProgress, setTranscribeProgress] = useState(0);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const controllerRef = useRef<AiTranscriptionController | null>(null);
  const previewSectionRef = useRef<HTMLDivElement | null>(null);
  const postProcessSectionRef = useRef<HTMLDivElement | null>(null);
  const generateSectionRef = useRef<HTMLDivElement | null>(null);
  const prevSuppressPercussionRef = useRef<boolean>(true);
  const lastSavedDownloadSigRef = useRef<string>('');

  const commitPostProcessUpdate = (): void => {
    setPpCommitTick((v) => v + 1);
  };

  const handleToggleSharedBpmMode = (): void => {
    const isCurrentlyManual = postProcess.customBpm !== null || postProcess.quantizeBpm !== null;
    if (isCurrentlyManual) {
      setPostProcess((prev) => ({
        ...prev,
        customBpm: null,
        quantizeBpm: null,
      }));
    } else {
      setBpmText('120');
      setPostProcess((prev) => ({
        ...prev,
        detectTempo: true,
        customBpm: 120,
        quantizeBpm: 120,
      }));
    }
    commitPostProcessUpdate();
  };

  const commitSharedBpmText = (): void => {
    const parsed = Number.parseInt(bpmText, 10);
    if (Number.isNaN(parsed)) {
      setBpmText(String(postProcess.customBpm ?? postProcess.quantizeBpm ?? 120));
      return;
    }
    const clamped = Math.max(40, Math.min(240, parsed));
    setBpmText(String(clamped));
    setPostProcess((prev) => ({
      ...prev,
      detectTempo: true,
      customBpm: clamped,
      quantizeBpm: clamped,
    }));
    commitPostProcessUpdate();
  };

  useEffect(() => {
    const cancelTask = (): void => {
      controllerRef.current?.cancel();
      controllerRef.current = null;
      aiWorkerClient.terminateCurrentWorker();
    };
    window.addEventListener('beforeunload', cancelTask);
    return () => {
      window.removeEventListener('beforeunload', cancelTask);
      cancelTask();
    };
  }, Array.of());

  const currentNeuralSig = useMemo(
    () =>
      buildNeuralOnlySignature(
        selectedFile,
        trimStartSec,
        trimEndSec,
        removeCenterVocal,
        vocalCancelDepth,
        channelMode,
        instrumentPreset,
        onsetThreshold,
        frameThreshold,
        minNoteDurationMs,
      ),
    [
      selectedFile,
      trimStartSec,
      trimEndSec,
      removeCenterVocal,
      vocalCancelDepth,
      channelMode,
      instrumentPreset,
      onsetThreshold,
      frameThreshold,
      minNoteDurationMs,
    ],
  );

  const isNeuralCachedForCurrentParams =
    neuralSession !== null &&
    currentNeuralSig !== '' &&
    neuralSession.neuralSignature === currentNeuralSig;

  // Мгновенный пересчёт превью и актуальных MIDI-байтов из кэша нейросети при изменении постобработки или транспонирования
  const livePreviewResult = useMemo<PreviewAnalysisResult | null>(() => {
    void ppCommitTick;
    if (!isNeuralCachedForCurrentParams || !neuralSession) {
      return null;
    }
    return buildPreviewAndMidiFromCache(neuralSession, postProcess, autoTranspose, manualTranspose);
  }, [
    isNeuralCachedForCurrentParams,
    neuralSession,
    postProcess,
    ppCommitTick,
    autoTranspose,
    manualTranspose,
  ]);

  useEffect(() => {
    if (livePreviewResult) {
      const maxStart = Math.max(
        0,
        Math.floor((livePreviewResult.totalBars - 1) / PREVIEW_BARS_PER_PAGE) *
          PREVIEW_BARS_PER_PAGE,
      );
      if (previewPageStartBar > maxStart) {
        setPreviewPageStartBar(maxStart);
      }
    }
  }, [livePreviewResult, previewPageStartBar]);

  const effectiveTranspose = livePreviewResult
    ? livePreviewResult.appliedTranspose
    : autoTranspose
      ? 0
      : manualTranspose;

  const togglePostProcessKey = (
    key: Exclude<
      keyof PostProcessSettings,
      | 'targetKey'
      | 'bassSplitMidi'
      | 'legatoGapMs'
      | 'strumAlignMs'
      | 'quantizeStrength'
      | 'quantizeBpm'
      | 'customBpm'
    >,
  ): void => {
    setPostProcess((prev) => {
      const nextVal = !prev[key];
      if (key === 'addPercussionTrack') {
        if (nextVal) {
          prevSuppressPercussionRef.current = prev.suppressPercussion;
          return { ...prev, addPercussionTrack: true, suppressPercussion: false };
        }
        return {
          ...prev,
          addPercussionTrack: false,
          suppressPercussion: prevSuppressPercussionRef.current,
        };
      }
      return { ...prev, [key]: nextVal };
    });
    commitPostProcessUpdate();
  };

  const handleResetSettings = (): void => {
    setRemoveCenterVocal(false);
    setVocalCancelDepth(1.0);
    setChannelMode('mono');
    setInstrumentPreset('guitar');
    setOnsetThreshold(0.55);
    setFrameThreshold(0.45);
    setMinNoteDurationMs(80);
    setPostProcess({ ...DEFAULT_POST_PROCESS_SETTINGS });
    setBpmText('120');
    setAutoTranspose(true);
    setManualTranspose(0);
    commitPostProcessUpdate();
  };

  const handleMediaSelected = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.item(0) ?? null;
    e.target.value = '';
    setSelectedFile(file);
    setDecodedBuffer(null);
    setNeuralSession(null);
    storeNeuralSessionInMemory(null);
    setPreviewPageStartBar(0);
    setErrorText(null);
    setStatusNotice(null);
    if (!file) return;

    setIsDecodingMedia(true);
    try {
      const rawBytes = await file.arrayBuffer();
      const decodeCtx = new AudioContext();
      const buffer = await decodeCtx.decodeAudioData(rawBytes);
      await decodeCtx.close();

      setDecodedBuffer(buffer);
      setTrimStartSec(0);
      setTrimEndSec(Number(buffer.duration.toFixed(1)));
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Failed to decode media audio track');
      setSelectedFile(null);
    } finally {
      setIsDecodingMedia(false);
    }
  };

  const handleCancelGeneration = (): void => {
    controllerRef.current?.cancel();
    controllerRef.current = null;
    aiWorkerClient.terminateCurrentWorker();
  };

  const buildTooltipText = (): string => {
    if (!decodedBuffer) return '';
    const isTrimmed =
      trimStartSec > 0.05 || trimEndSec < Math.max(0.1, decodedBuffer.duration - 0.05);
    const parts: string[] = Array.of();
    if (isTrimmed) {
      parts.push(
        `${locale === 'ru' ? 'Отрезок' : 'Segment'}: ${formatSecondsTag(trimStartSec)}–${formatSecondsTag(trimEndSec)}`,
      );
    }
    if (removeCenterVocal) {
      parts.push(`${t('ai_pre_vocal_cancel')} (${Math.round(vocalCancelDepth * 100)}%)`);
    }
    if (effectiveTranspose !== 0) {
      parts.push(
        `${t('ai_manual_transpose_label')}: ${effectiveTranspose > 0 ? `+${effectiveTranspose}` : effectiveTranspose}`,
      );
    }
    parts.push(`${t('ai_channel_label')}: ${channelMode}`);
    parts.push(`${t('ai_instrument_label')}: ${instrumentPreset}`);
    parts.push(
      `Onset: ${onsetThreshold.toFixed(2)}, Frame: ${frameThreshold.toFixed(2)}, Min: ${minNoteDurationMs} ms`,
    );
    return parts.join(' | ');
  };

  const handleRunGeneration = async (): Promise<void> => {
    if (!selectedFile || !decodedBuffer || isNeuralCachedForCurrentParams) return;
    const sigAtStart = currentNeuralSig;
    const controller = new AiTranscriptionController();
    controllerRef.current = controller;

    setErrorText(null);
    setStatusNotice(null);
    setIsTranscribing(true);
    setTranscribeProgress(0);

    try {
      const output = await transcribeDecodedAudioToMidi(
        decodedBuffer,
        {
          channelMode,
          removeCenterVocal,
          vocalCancelDepth,
          onsetThreshold,
          frameThreshold,
          minNoteDurationMs,
          instrumentPreset,
          postProcess,
          startSec: trimStartSec,
          endSec: trimEndSec,
          transposeSemitones: autoTranspose ? 0 : manualTranspose,
        },
        controller,
        (pct) => setTranscribeProgress(pct),
      );

      const newSession: CachedNeuralSession = {
        neuralSignature: sigAtStart,
        fileName: selectedFile.name,
        channelMode,
        instrumentPreset,
        minNoteDurationMs,
        startSec: trimStartSec,
        endSec: trimEndSec,
        totalDurationSec: decodedBuffer.duration,
        primaryRawNotes: output.primaryRawNotes,
        secondaryRawNotes: output.secondaryRawNotes,
        mono22kSamples: output.mono22kSamples,
      };

      storeNeuralSessionInMemory(newSession);
      setNeuralSession(newSession);
      setPreviewPageStartBar(0);

      const initialPreview = buildPreviewAndMidiFromCache(
        newSession,
        postProcess,
        autoTranspose,
        manualTranspose,
      );

      const formattedName = buildTranscribedResultName({
        sourceFileName: selectedFile.name,
        startSec: trimStartSec,
        endSec: trimEndSec,
        totalDurationSec: decodedBuffer.duration,
        onsetThreshold,
        frameThreshold,
        minNoteDurationMs,
      });

      const downloadSig = `${sigAtStart}|${JSON.stringify(postProcess)}|${initialPreview.appliedTranspose}`;
      lastSavedDownloadSigRef.current = downloadSig;

      const item: AiMidiGenerationItem = {
        id: crypto.randomUUID(),
        fileName: formattedName,
        notesCount: initialPreview.notesCount,
        durationSec: Math.round(initialPreview.activeDurationSec),
        channelMode,
        createdAt: Date.now(),
        midiBase64: uint8ToBase64(initialPreview.midiBytes),
        configSignature: downloadSig,
        settingsTooltip: buildTooltipText(),
      };
      addAiGeneration(item);
    } catch (err) {
      if (err instanceof AiTaskCancelledError) {
        setStatusNotice(t('ai_cancelled_status'));
      } else {
        setErrorText(err instanceof Error ? err.message : 'Transcription failed');
      }
    } finally {
      controllerRef.current = null;
      setIsTranscribing(false);
    }
  };

  const handleDownloadCurrentPreviewMidi = (): void => {
    if (!selectedFile || !decodedBuffer || !livePreviewResult) return;

    const formattedName = buildTranscribedResultName({
      sourceFileName: selectedFile.name,
      startSec: trimStartSec,
      endSec: trimEndSec,
      totalDurationSec: decodedBuffer.duration,
      onsetThreshold,
      frameThreshold,
      minNoteDurationMs,
    });

    const downloadSig = `${currentNeuralSig}|${JSON.stringify(postProcess)}|${livePreviewResult.appliedTranspose}`;
    if (lastSavedDownloadSigRef.current !== downloadSig) {
      lastSavedDownloadSigRef.current = downloadSig;
      addAiGeneration({
        id: crypto.randomUUID(),
        fileName: formattedName,
        notesCount: livePreviewResult.notesCount,
        durationSec: Math.round(livePreviewResult.activeDurationSec),
        channelMode,
        createdAt: Date.now(),
        midiBase64: uint8ToBase64(livePreviewResult.midiBytes),
        configSignature: downloadSig,
        settingsTooltip: buildTooltipText(),
      });
    }

    triggerMidiDownload(livePreviewResult.midiBytes, formattedName);
  };

  const waveHighlightRange = useMemo(() => {
    if (!livePreviewResult) return null;
    const pageStartOffset = previewPageStartBar * livePreviewResult.barDurationSec;
    const pageEndOffset = Math.min(
      livePreviewResult.clippedDurationSec,
      (previewPageStartBar + PREVIEW_BARS_PER_PAGE) * livePreviewResult.barDurationSec,
    );
    return {
      startSec: livePreviewResult.clippedStartSec + pageStartOffset,
      endSec: livePreviewResult.clippedStartSec + pageEndOffset,
    };
  }, [livePreviewResult, previewPageStartBar]);

  const currentResultDisplayName = useMemo(() => {
    if (!selectedFile || !decodedBuffer) return '';
    return buildTranscribedResultName({
      sourceFileName: selectedFile.name,
      startSec: trimStartSec,
      endSec: trimEndSec,
      totalDurationSec: decodedBuffer.duration,
      onsetThreshold,
      frameThreshold,
      minNoteDurationMs,
    });
  }, [
    selectedFile,
    decodedBuffer,
    trimStartSec,
    trimEndSec,
    onsetThreshold,
    frameThreshold,
    minNoteDurationMs,
  ]);

  type BoolPpKey = Exclude<
    keyof PostProcessSettings,
    | 'enabled'
    | 'targetKey'
    | 'bassSplitMidi'
    | 'legatoGapMs'
    | 'strumAlignMs'
    | 'quantizeStrength'
    | 'quantizeBpm'
    | 'customBpm'
  >;

  const subCheckboxes: Array<{ key: BoolPpKey; label: string; tip: string }> = Array.of(
    { key: 'noiseFilter', label: t('ai_pp_noise'), tip: t('ai_pp_desc_noise') },
    {
      key: 'mergeLegato',
      label: t('ai_pp_legato'),
      tip: t('ai_pp_desc_legato').replace('75', String(postProcess.legatoGapMs)),
    },
    { key: 'debounceRetrigger', label: t('ai_pp_debounce'), tip: t('ai_pp_desc_debounce') },
    { key: 'suppressSemitones', label: t('ai_pp_semitones'), tip: t('ai_pp_desc_semitones') },
    { key: 'suppressHarmonics', label: t('ai_pp_harmonics'), tip: t('ai_pp_desc_harmonics') },
    { key: 'suppressPercussion', label: t('ai_pp_percussion'), tip: t('ai_pp_desc_percussion') },
    { key: 'graceNoteCleaner', label: t('ai_pp_grace_notes'), tip: t('ai_pp_desc_grace_notes') },
    { key: 'chordChangeDamper', label: t('ai_pp_chord_damper'), tip: t('ai_pp_desc_chord_damper') },
    {
      key: 'alignStrums',
      label: t('ai_pp_strum_align'),
      tip: t('ai_pp_desc_strum_align').replace('35', String(postProcess.strumAlignMs)),
    },
    { key: 'limitPolyphony', label: t('ai_pp_polyphony'), tip: t('ai_pp_desc_polyphony') },
    { key: 'normalizeVelocity', label: t('ai_pp_velocity'), tip: t('ai_pp_desc_velocity') },
    { key: 'quantizeGrid', label: t('ai_pp_quantize'), tip: t('ai_pp_desc_quantize') },
    { key: 'splitBassMelody', label: t('ai_pp_split_bass'), tip: t('ai_pp_desc_split_bass') },
    {
      key: 'addPercussionTrack',
      label: t('ai_pp_add_percussion'),
      tip: t('ai_pp_desc_add_percussion'),
    },
    { key: 'keySnapEnabled', label: t('ai_pp_key_snap'), tip: t('ai_pp_desc_key_snap') },
  );

  const showPpWarningCard = !dismissedAiPpTip && !hidePpTipSession;
  const showPreviewFastHintCard =
    livePreviewResult !== null && !dismissedAiPreviewHint && !hidePreviewHintSession;

  return (
    <div className="space-y-5 font-code text-xs">
      <AiTranscriptionGuide />

      <div className="p-4 rounded border border-border-subtle bg-bg-primary space-y-4">
        <div className="pb-3 border-b border-border-subtle flex flex-wrap items-center gap-2.5">
          <label
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded bg-accent-cyan text-bg-primary font-bold ${
              isTranscribing || isDecodingMedia
                ? 'opacity-40 cursor-not-allowed'
                : 'hover:opacity-90 cursor-pointer'
            }`}
          >
            {isDecodingMedia ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileAudio className="w-4 h-4" />
            )}
            <span>{isDecodingMedia ? t('ai_decoding_media') : t('ai_pick_audio')}</span>
            <input
              type="file"
              disabled={isTranscribing || isDecodingMedia}
              accept="audio/*,video/*,.mp3,.wav,.ogg,.flac,.m4a,.mp4,.webm,.mov,.mkv"
              onChange={(e) => void handleMediaSelected(e)}
              className="hidden"
            />
          </label>
          <span className="text-fg-muted truncate max-w-[280px]">
            {selectedFile ? selectedFile.name : t('ai_no_file')}
          </span>
        </div>

        <div className="pb-3 border-b border-border-subtle space-y-2">
          <div className="font-bold text-accent-cyan">{t('ai_pre_title')}:</div>
          <div className="flex items-center gap-2">
            <input
              id="pre-vocal-cancel"
              type="checkbox"
              disabled={isTranscribing}
              checked={removeCenterVocal}
              onChange={(e) => setRemoveCenterVocal(e.target.checked)}
              className="accent-accent-cyan cursor-pointer disabled:cursor-not-allowed shrink-0"
            />
            <label
              htmlFor="pre-vocal-cancel"
              className={`inline-flex items-center gap-1.5 ${
                !isTranscribing
                  ? 'text-fg-secondary cursor-pointer'
                  : 'text-fg-muted opacity-45 cursor-not-allowed'
              }`}
            >
              <span>{t('ai_pre_vocal_cancel')}</span>
              <span
                data-tip={t('ai_pre_desc_vocal_cancel')}
                onClick={(e) => e.preventDefault()}
                className="cursor-help inline-flex text-fg-muted hover:text-accent-cyan"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </span>
            </label>
          </div>

          {removeCenterVocal && (
            <div className="pl-5 pr-2 space-y-1 max-w-sm">
              <div className="flex justify-between text-[11px] text-fg-muted">
                <span>{t('ai_pre_vocal_depth')}:</span>
                <strong className="text-accent-cyan">{Math.round(vocalCancelDepth * 100)}%</strong>
              </div>
              <input
                type="range"
                disabled={isTranscribing}
                min={0.1}
                max={1.0}
                step={0.05}
                value={vocalCancelDepth}
                onChange={(e) => setVocalCancelDepth(Number(e.target.value))}
                className="w-full accent-accent-cyan cursor-pointer"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-fg-muted block">{t('ai_channel_label')}:</span>
            <select
              disabled={isTranscribing || removeCenterVocal}
              value={channelMode}
              onChange={(e) =>
                setChannelMode(e.target.value as TranscriptionOptions['channelMode'])
              }
              className="w-full px-2.5 py-1.5 rounded border border-border-subtle bg-bg-secondary text-accent-cyan font-bold outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="mono">{t('ai_channel_mono')}</option>
              <option value="stereo-l-melody-r-accomp">{t('ai_channel_l_mel_r_acc')}</option>
              <option value="stereo-r-melody-l-accomp">{t('ai_channel_r_mel_l_acc')}</option>
              <option value="stereo-left">{t('ai_channel_left')}</option>
              <option value="stereo-right">{t('ai_channel_right')}</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-fg-muted block">{t('ai_instrument_label')}:</span>
            <select
              disabled={isTranscribing}
              value={instrumentPreset}
              onChange={(e) =>
                setInstrumentPreset(e.target.value as TranscriptionOptions['instrumentPreset'])
              }
              className="w-full px-2.5 py-1.5 rounded border border-border-subtle bg-bg-secondary text-accent-orange font-bold outline-none cursor-pointer disabled:opacity-50"
            >
              <option value="guitar">{t('ai_inst_guitar')}</option>
              <option value="ukulele-high-g">{t('ai_inst_ukulele_high_g')}</option>
              <option value="ukulele-low-g">{t('ai_inst_ukulele_low_g')}</option>
              <option value="ukulele-baritone">{t('ai_inst_ukulele_baritone')}</option>
              <option value="piano">{t('ai_inst_piano')}</option>
              <option value="all">{t('ai_inst_all')}</option>
            </select>
          </label>
        </div>

        <div className="w-full p-3.5 rounded border border-accent-purple/40 bg-bg-secondary space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border-subtle/70">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-accent-purple shrink-0" />
              <span className="font-bold text-fg-primary">{t('ai_weights_title')}</span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-accent-green font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t('ai_weights_ready')}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[0.85fr_1fr_1.15fr] gap-3">
            <label className="space-y-1">
              <span className="text-fg-muted flex justify-between gap-1">
                <span className="truncate">{t('ai_onset_label')}:</span>
                <strong className="text-accent-purple shrink-0">{onsetThreshold.toFixed(2)}</strong>
              </span>
              <input
                type="range"
                disabled={isTranscribing}
                min={0.2}
                max={0.85}
                step={0.05}
                value={onsetThreshold}
                onChange={(e) => setOnsetThreshold(Number(e.target.value))}
                className="w-full accent-accent-purple cursor-pointer disabled:opacity-50"
              />
            </label>

            <label className="space-y-1">
              <span className="text-fg-muted flex justify-between gap-1">
                <span className="truncate">{t('ai_frame_label')}:</span>
                <strong className="text-accent-cyan shrink-0">{frameThreshold.toFixed(2)}</strong>
              </span>
              <input
                type="range"
                disabled={isTranscribing}
                min={0.15}
                max={0.75}
                step={0.05}
                value={frameThreshold}
                onChange={(e) => setFrameThreshold(Number(e.target.value))}
                className="w-full accent-accent-cyan cursor-pointer disabled:opacity-50"
              />
            </label>

            <label className="space-y-1">
              <span className="text-fg-muted flex justify-between gap-1">
                <span className="truncate">{t('ai_min_len_label')}:</span>
                <strong className="text-accent-green shrink-0">{minNoteDurationMs} ms</strong>
              </span>
              <input
                type="range"
                disabled={isTranscribing}
                min={30}
                max={180}
                step={5}
                value={minNoteDurationMs}
                onChange={(e) => setMinNoteDurationMs(Number(e.target.value))}
                className="w-full accent-accent-green cursor-pointer disabled:opacity-50"
              />
            </label>
          </div>
        </div>

        <div ref={generateSectionRef} className="pt-3 border-t border-border-subtle space-y-3">
          {decodedBuffer && (
            <AudioTrimmerWave
              audioBuffer={decodedBuffer}
              startSec={trimStartSec}
              endSec={trimEndSec}
              highlightRangeSec={waveHighlightRange}
              removeCenterVocal={removeCenterVocal}
              vocalCancelDepth={vocalCancelDepth}
              disabled={isTranscribing}
              onChangeRange={(nextS, nextE) => {
                setTrimStartSec(nextS);
                setTrimEndSec(nextE);
              }}
            />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <span
              data-tip={
                !decodedBuffer
                  ? t('ai_select_file_first_hint')
                  : isNeuralCachedForCurrentParams
                    ? t('ai_neural_already_done_hint')
                    : undefined
              }
              className="inline-flex"
            >
              <button
                type="button"
                disabled={
                  !decodedBuffer ||
                  isTranscribing ||
                  isDecodingMedia ||
                  isNeuralCachedForCurrentParams
                }
                onClick={() => void handleRunGeneration()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-accent-green text-bg-primary font-bold hover:opacity-90 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isTranscribing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                <span>
                  {isTranscribing
                    ? `${t('ai_processing')} ${transcribeProgress}%`
                    : t('ai_start_btn')}
                </span>
              </button>
            </span>

            {isTranscribing && (
              <button
                type="button"
                onClick={handleCancelGeneration}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-accent-red/50 bg-accent-red/15 text-accent-red font-bold hover:bg-accent-red/25 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>{t('ai_cancel_btn')}</span>
              </button>
            )}

            {livePreviewResult && (
              <button
                type="button"
                onClick={() =>
                  postProcessSectionRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                  })
                }
                className="text-accent-cyan underline hover:opacity-85 font-semibold cursor-pointer ml-1"
              >
                {t('ai_scroll_to_pp_link')}
              </button>
            )}
          </div>

          {statusNotice && (
            <div className="p-2.5 rounded border border-accent-yellow/45 bg-accent-yellow/10 text-accent-yellow">
              {statusNotice}
            </div>
          )}

          {errorText && (
            <div className="p-2.5 rounded border border-accent-red/50 bg-accent-red/10 text-accent-red">
              {errorText}
            </div>
          )}

          {livePreviewResult && (
            <div className="p-3 rounded border border-accent-green/50 bg-accent-green/10 flex flex-wrap items-center justify-between gap-2">
              <span className="text-accent-green font-bold">
                {currentResultDisplayName} — {livePreviewResult.notesCount} {t('ai_notes_word')}
              </span>
              <button
                type="button"
                onClick={handleDownloadCurrentPreviewMidi}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-accent-green text-bg-primary font-bold hover:opacity-90 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('ai_download_midi')}</span>
              </button>
            </div>
          )}
        </div>

        <div ref={previewSectionRef} className="space-y-2.5">
          <AiScorePreviewBox
            preview={livePreviewResult}
            pageStartBar={previewPageStartBar}
            onChangePageStartBar={setPreviewPageStartBar}
            autoTranspose={autoTranspose}
            manualTranspose={manualTranspose}
            onToggleAutoTranspose={() => {
              setAutoTranspose((prev) => {
                const next = !prev;
                if (!next) {
                  setManualTranspose(0);
                }
                return next;
              });
            }}
            onChangeManualTranspose={setManualTranspose}
            onScrollToGenerate={() =>
              generateSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }
            disabled={isTranscribing}
          />

          {showPreviewFastHintCard && (
            <div className="p-2.5 rounded border border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="leading-relaxed">{t('ai_preview_fast_hint')}</p>
                <button
                  type="button"
                  title={t('hint_close')}
                  onClick={() => {
                    if (neverShowPreviewHint) dismissAiPreviewHint();
                    setHidePreviewHintSession(true);
                  }}
                  className="p-0.5 rounded text-accent-cyan/70 hover:text-accent-red cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-accent-cyan/20 text-[11px]">
                <label className="inline-flex items-center gap-1.5 text-accent-cyan/85 hover:text-accent-cyan cursor-pointer">
                  <input
                    type="checkbox"
                    checked={neverShowPreviewHint}
                    onChange={(e) => setNeverShowPreviewHint(e.target.checked)}
                    className="accent-accent-cyan cursor-pointer"
                  />
                  <span>{t('hint_dont_show_again')}</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (neverShowPreviewHint) dismissAiPreviewHint();
                    setHidePreviewHintSession(true);
                  }}
                  className="px-2 py-0.5 rounded border border-accent-cyan/40 bg-bg-secondary/60 text-accent-cyan hover:border-accent-cyan cursor-pointer"
                >
                  {t('hint_close')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Независимый блок определения/выбора темпа BPM (не отключается при выключении постобработки и связан с Авто BPM) */}
        <div
          className={`pt-3 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2 ${
            isTranscribing ? 'opacity-45 pointer-events-none' : ''
          }`}
        >
          <div className="inline-flex items-center gap-1.5">
            <span className="font-bold text-accent-cyan">{t('ai_pp_detect_tempo')}</span>
            <span
              data-tip={t('ai_pp_desc_detect_tempo')}
              className="text-fg-muted hover:text-accent-cyan cursor-help"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px]">
            <button
              type="button"
              disabled={isTranscribing}
              onClick={handleToggleSharedBpmMode}
              className={`px-2.5 py-1 rounded border cursor-pointer disabled:cursor-not-allowed ${
                postProcess.customBpm === null
                  ? 'border-accent-cyan bg-accent-cyan/15 text-accent-cyan font-bold'
                  : 'border-border-subtle bg-bg-secondary text-fg-muted hover:text-fg-primary'
              }`}
            >
              {postProcess.customBpm === null
                ? `${t('ai_quantize_bpm_auto')}${livePreviewResult ? `:${Math.round(livePreviewResult.bpm)}` : ''}`
                : t('ai_quantize_bpm_manual')}
            </button>

            {postProcess.customBpm !== null && (
              <input
                type="text"
                inputMode="numeric"
                disabled={isTranscribing}
                maxLength={3}
                value={bpmText}
                onChange={(e) => setBpmText(e.target.value.replace(/[^\d]/g, ''))}
                onBlur={commitSharedBpmText}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                className="w-14 px-1.5 py-1 rounded border border-border-subtle bg-bg-secondary text-center font-bold text-accent-orange outline-none focus:border-accent-orange disabled:cursor-not-allowed"
              />
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-border-subtle space-y-2.5">
          <div ref={postProcessSectionRef} className="inline-flex items-center gap-1.5">
            <label
              className={`inline-flex items-center gap-2 font-bold ${
                isTranscribing
                  ? 'text-fg-muted opacity-45 cursor-not-allowed'
                  : 'text-accent-purple cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                disabled={isTranscribing}
                checked={postProcess.enabled}
                onChange={() => togglePostProcessKey('enabled')}
                className="accent-accent-purple cursor-pointer disabled:cursor-not-allowed"
              />
              <span>{t('ai_pp_master')}</span>
            </label>
            <span data-tip={t('ai_pp_desc_master')} className="text-accent-cyan cursor-help">
              <HelpCircle className="w-3.5 h-3.5" />
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 pl-1 items-start">
            {[
              subCheckboxes.filter((_, i) => i % 2 === 0),
              subCheckboxes.filter((_, i) => i % 2 === 1),
            ].map((colItems, colIdx) => (
              <div key={`pp-col-${colIdx}`} className="space-y-2">
                {colItems.map((cb) => {
                  const words = cb.label.split(' ');
                  const lastWord = words.pop() ?? '';
                  const prefixText = words.join(' ');
                  const isItemDisabled =
                    !postProcess.enabled ||
                    isTranscribing ||
                    (cb.key === 'suppressPercussion' && postProcess.addPercussionTrack);

                  return (
                    <div key={cb.key} className="space-y-1.5">
                      <div className="flex items-start gap-2">
                        <input
                          id={`pp-${cb.key}`}
                          type="checkbox"
                          checked={postProcess[cb.key]}
                          disabled={isItemDisabled}
                          onChange={() => togglePostProcessKey(cb.key)}
                          className="mt-0.5 accent-accent-cyan cursor-pointer disabled:cursor-not-allowed shrink-0"
                        />
                        <label
                          htmlFor={`pp-${cb.key}`}
                          className={`leading-snug ${
                            !isItemDisabled
                              ? 'text-fg-secondary cursor-pointer'
                              : 'text-fg-muted opacity-45 cursor-not-allowed'
                          }`}
                        >
                          {prefixText ? `${prefixText} ` : ''}
                          <span className="whitespace-nowrap inline-flex items-center gap-1">
                            <span>{lastWord}</span>
                            <span
                              data-tip={cb.tip}
                              onClick={(e) => e.preventDefault()}
                              className="cursor-help inline-flex text-fg-muted hover:text-accent-cyan"
                            >
                              <HelpCircle className="w-3.5 h-3.5" />
                            </span>
                          </span>
                        </label>
                      </div>

                      {cb.key === 'mergeLegato' &&
                        postProcess.enabled &&
                        postProcess.mergeLegato && (
                          <div
                            className={`pl-5 space-y-1 max-w-[185px] ${
                              isTranscribing ? 'opacity-45 pointer-events-none' : ''
                            }`}
                          >
                            <div className="flex justify-between gap-2 text-[11px] text-fg-muted">
                              <span className="truncate">{t('ai_legato_gap_label')}:</span>
                              <strong className="text-accent-cyan shrink-0">
                                {postProcess.legatoGapMs} ms
                              </strong>
                            </div>
                            <input
                              type="range"
                              disabled={isTranscribing}
                              min={20}
                              max={200}
                              step={5}
                              value={postProcess.legatoGapMs}
                              onChange={(e) =>
                                setPostProcess((prev) => ({
                                  ...prev,
                                  legatoGapMs: Number(e.target.value),
                                }))
                              }
                              onPointerUp={commitPostProcessUpdate}
                              onKeyUp={commitPostProcessUpdate}
                              className="w-full accent-accent-cyan cursor-pointer disabled:cursor-not-allowed"
                            />
                          </div>
                        )}

                      {cb.key === 'alignStrums' &&
                        postProcess.enabled &&
                        postProcess.alignStrums && (
                          <div
                            className={`pl-5 space-y-1 max-w-[185px] ${
                              isTranscribing ? 'opacity-45 pointer-events-none' : ''
                            }`}
                          >
                            <div className="flex justify-between gap-2 text-[11px] text-fg-muted">
                              <span className="truncate">{t('ai_strum_align_label')}:</span>
                              <strong className="text-accent-purple shrink-0">
                                {postProcess.strumAlignMs} ms
                              </strong>
                            </div>
                            <input
                              type="range"
                              disabled={isTranscribing}
                              min={10}
                              max={100}
                              step={5}
                              value={postProcess.strumAlignMs}
                              onChange={(e) =>
                                setPostProcess((prev) => ({
                                  ...prev,
                                  strumAlignMs: Number(e.target.value),
                                }))
                              }
                              onPointerUp={commitPostProcessUpdate}
                              onKeyUp={commitPostProcessUpdate}
                              className="w-full accent-accent-purple cursor-pointer disabled:cursor-not-allowed"
                            />
                          </div>
                        )}

                      {cb.key === 'quantizeGrid' &&
                        postProcess.enabled &&
                        postProcess.quantizeGrid && (
                          <div
                            className={`pl-5 space-y-2 max-w-[195px] ${
                              isTranscribing ? 'opacity-45 pointer-events-none' : ''
                            }`}
                          >
                            <div className="space-y-1">
                              <div className="flex justify-between gap-2 text-[11px] text-fg-muted">
                                <span className="truncate">{t('ai_quantize_strength_label')}:</span>
                                <strong className="text-accent-green shrink-0">
                                  {postProcess.quantizeStrength}%
                                </strong>
                              </div>
                              <input
                                type="range"
                                disabled={isTranscribing}
                                min={10}
                                max={100}
                                step={5}
                                value={postProcess.quantizeStrength}
                                onChange={(e) =>
                                  setPostProcess((prev) => ({
                                    ...prev,
                                    quantizeStrength: Number(e.target.value),
                                  }))
                                }
                                onPointerUp={commitPostProcessUpdate}
                                onKeyUp={commitPostProcessUpdate}
                                className="w-full accent-accent-green cursor-pointer disabled:cursor-not-allowed"
                              />
                            </div>

                            <div className="flex items-center justify-between gap-1.5 text-[11px]">
                              <button
                                type="button"
                                disabled={isTranscribing}
                                onClick={handleToggleSharedBpmMode}
                                className={`px-2 py-0.5 rounded border cursor-pointer disabled:cursor-not-allowed ${
                                  postProcess.quantizeBpm === null
                                    ? 'border-accent-cyan bg-accent-cyan/15 text-accent-cyan font-bold'
                                    : 'border-border-subtle bg-bg-secondary text-fg-muted hover:text-fg-primary'
                                }`}
                              >
                                {postProcess.quantizeBpm === null
                                  ? `${t('ai_quantize_bpm_auto')}${livePreviewResult ? `:${Math.round(livePreviewResult.bpm)}` : ''}`
                                  : t('ai_quantize_bpm_manual')}
                              </button>

                              {postProcess.quantizeBpm !== null && (
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  disabled={isTranscribing}
                                  maxLength={3}
                                  value={bpmText}
                                  onChange={(e) => setBpmText(e.target.value.replace(/[^\d]/g, ''))}
                                  onBlur={commitSharedBpmText}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.currentTarget.blur();
                                    }
                                  }}
                                  className="w-14 px-1.5 py-0.5 rounded border border-border-subtle bg-bg-secondary text-center font-bold text-accent-orange outline-none focus:border-accent-orange disabled:cursor-not-allowed"
                                />
                              )}
                            </div>
                          </div>
                        )}

                      {cb.key === 'splitBassMelody' &&
                        postProcess.enabled &&
                        postProcess.splitBassMelody && (
                          <div
                            className={`pl-5 space-y-1 max-w-[185px] ${
                              isTranscribing ? 'opacity-45 pointer-events-none' : ''
                            }`}
                          >
                            <div className="flex justify-between gap-2 text-[11px] text-fg-muted">
                              <span className="truncate">{t('ai_bass_split_label')}:</span>
                              <strong className="text-accent-orange shrink-0">
                                {Note.fromMidiSharps(postProcess.bassSplitMidi)} (
                                {postProcess.bassSplitMidi})
                              </strong>
                            </div>
                            <input
                              type="range"
                              disabled={isTranscribing}
                              min={40}
                              max={67}
                              step={1}
                              value={postProcess.bassSplitMidi}
                              onChange={(e) =>
                                setPostProcess((prev) => ({
                                  ...prev,
                                  bassSplitMidi: Number(e.target.value),
                                }))
                              }
                              onPointerUp={commitPostProcessUpdate}
                              onKeyUp={commitPostProcessUpdate}
                              className="w-full accent-accent-orange cursor-pointer disabled:cursor-not-allowed"
                            />
                          </div>
                        )}

                      {cb.key === 'keySnapEnabled' &&
                        postProcess.enabled &&
                        postProcess.keySnapEnabled && (
                          <div
                            className={`pl-5 ${
                              isTranscribing ? 'opacity-45 pointer-events-none' : ''
                            }`}
                          >
                            <select
                              disabled={isTranscribing}
                              value={postProcess.targetKey}
                              onChange={(e) => {
                                setPostProcess((prev) => ({ ...prev, targetKey: e.target.value }));
                                commitPostProcessUpdate();
                              }}
                              className="w-full max-w-[180px] px-2 py-1 rounded border border-border-subtle bg-bg-secondary text-accent-green font-bold outline-none cursor-pointer disabled:cursor-not-allowed"
                            >
                              {KEY_OPTIONS.map((k) => (
                                <option key={k} value={k}>
                                  {k}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={isTranscribing}
              onClick={handleResetSettings}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-bg-secondary text-fg-secondary hover:text-accent-orange hover:border-accent-orange cursor-pointer disabled:opacity-40"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t('ai_reset_settings')}</span>
            </button>
          </div>

          {showPpWarningCard && (
            <div className="p-2.5 rounded border border-accent-yellow/35 bg-accent-yellow/10 text-accent-yellow/90 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="leading-relaxed">{t('ai_pp_tip_footer')}</p>
                <button
                  type="button"
                  title={t('hint_close')}
                  onClick={() => {
                    if (neverShowPpTip) dismissAiPpTip();
                    setHidePpTipSession(true);
                  }}
                  className="p-0.5 rounded text-accent-yellow/70 hover:text-accent-red cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-accent-yellow/20 text-[11px]">
                <label className="inline-flex items-center gap-1.5 text-accent-yellow/80 hover:text-accent-yellow cursor-pointer">
                  <input
                    type="checkbox"
                    checked={neverShowPpTip}
                    onChange={(e) => setNeverShowPpTip(e.target.checked)}
                    className="accent-accent-yellow cursor-pointer"
                  />
                  <span>{t('hint_dont_show_again')}</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (neverShowPpTip) dismissAiPpTip();
                    setHidePpTipSession(true);
                  }}
                  className="px-2 py-0.5 rounded border border-accent-yellow/35 bg-bg-secondary/60 text-accent-yellow hover:border-accent-yellow cursor-pointer"
                >
                  {t('hint_close')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <AiGenerationHistory />
    </div>
  );
}
