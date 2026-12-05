import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  type KeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';

interface AudioTrimmerWaveProps {
  audioBuffer: AudioBuffer;
  startSec: number;
  endSec: number;
  highlightRangeSec?: { startSec: number; endSec: number } | null;
  removeCenterVocal?: boolean;
  vocalCancelDepth?: number;
  disabled?: boolean;
  onChangeRange: (nextStartSec: number, nextEndSec: number) => void;
  onCommitRange?: (nextStartSec: number, nextEndSec: number) => void;
}

/**
 * Форматирует секунды в компактный вид (например, 12.4s или 1:05.2).
 */
export function formatSecondsTag(sec: number): string {
  const safe = Math.max(0, sec);
  if (safe < 60) {
    return `${safe.toFixed(1)}s`;
  }
  const mins = Math.floor(safe / 60);
  const rem = (safe % 60).toFixed(1).padStart(4, '0');
  return `${mins}:${rem}`;
}

/**
 * Отображает интерактивную звуковую волну с перетаскиваемыми рамками, ручным вводом секунд и предпрослушиванием.
 */
export function AudioTrimmerWave({
  audioBuffer,
  startSec,
  endSec,
  highlightRangeSec = null,
  removeCenterVocal = false,
  vocalCancelDepth = 1.0,
  disabled = false,
  onChangeRange,
  onCommitRange,
}: AudioTrimmerWaveProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  const duration = Math.max(0.1, audioBuffer.duration);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragModeRef = useRef<'start' | 'end' | null>(null);

  const [startText, setStartText] = useState(startSec.toFixed(1));
  const [endText, setEndText] = useState(endSec.toFixed(1));
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [playheadSec, setPlayheadSec] = useState<number | null>(null);

  const previewCtxRef = useRef<AudioContext | null>(null);
  const previewSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setStartText(startSec.toFixed(1));
  }, [startSec]);

  useEffect(() => {
    setEndText(endSec.toFixed(1));
  }, [endSec]);

  const peaks = useMemo(() => {
    const barsCount = 140;
    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;
    const step = Math.max(1, Math.floor(ch0.length / barsCount));
    const result: number[] = [];

    for (let b = 0; b < barsCount; b += 1) {
      const from = b * step;
      const to = Math.min(ch0.length, from + step);
      let peak = 0;
      const stride = Math.max(1, Math.floor((to - from) / 48));
      for (let i = from; i < to; i += stride) {
        const amp = Math.max(Math.abs(ch0[i] ?? 0), Math.abs(ch1[i] ?? 0));
        if (amp > peak) peak = amp;
      }
      result.push(Math.max(0.05, Math.min(1, peak)));
    }
    return result;
  }, [audioBuffer]);

  const stopPreview = (): void => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (previewSrcRef.current) {
      try {
        previewSrcRef.current.stop();
        previewSrcRef.current.disconnect();
      } catch {
        // Игнорируем повторную остановку
      }
      previewSrcRef.current = null;
    }
    if (previewCtxRef.current) {
      void previewCtxRef.current.close();
      previewCtxRef.current = null;
    }
    setIsPlayingPreview(false);
    setPlayheadSec(null);
  };

  useEffect(() => {
    return () => {
      stopPreview();
    };
  }, [audioBuffer]);

  const commitStartInput = (): void => {
    const parsed = Number.parseFloat(startText.replace(',', '.'));
    if (Number.isNaN(parsed)) {
      setStartText(startSec.toFixed(1));
      return;
    }
    const clamped = Number(Math.max(0, Math.min(parsed, Math.max(0, endSec - 0.5))).toFixed(1));
    setStartText(clamped.toFixed(1));
    onChangeRange(clamped, endSec);
    onCommitRange?.(clamped, endSec);
  };

  const commitEndInput = (): void => {
    const parsed = Number.parseFloat(endText.replace(',', '.'));
    if (Number.isNaN(parsed)) {
      setEndText(endSec.toFixed(1));
      return;
    }
    const clamped = Number(
      Math.max(Math.min(duration, startSec + 0.5), Math.min(duration, parsed)).toFixed(1),
    );
    setEndText(clamped.toFixed(1));
    onChangeRange(startSec, clamped);
    onCommitRange?.(startSec, clamped);
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>, commitFn: () => void): void => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitFn();
      e.currentTarget.blur();
    }
  };

  const togglePreview = async (): Promise<void> => {
    if (isPlayingPreview) {
      stopPreview();
      return;
    }
    const segDuration = Math.max(0.1, endSec - startSec);
    const ctx = new AudioContext();
    const src = ctx.createBufferSource();

    if (removeCenterVocal && audioBuffer.numberOfChannels > 1) {
      const processed = ctx.createBuffer(1, audioBuffer.length, audioBuffer.sampleRate);
      const out = processed.getChannelData(0);
      const left = audioBuffer.getChannelData(0);
      const right = audioBuffer.getChannelData(1);
      const gainComp = 1 / Math.max(1, 1 + vocalCancelDepth * 0.45);
      for (let i = 0; i < audioBuffer.length; i += 1) {
        const l = left[i] ?? 0;
        const r = right[i] ?? 0;
        out[i] = Math.max(-1, Math.min(1, (l - vocalCancelDepth * r) * gainComp));
      }
      src.buffer = processed;
    } else {
      src.buffer = audioBuffer;
    }

    src.connect(ctx.destination);

    previewCtxRef.current = ctx;
    previewSrcRef.current = src;
    setIsPlayingPreview(true);

    const startedAtCtx = ctx.currentTime;
    src.onended = () => {
      stopPreview();
    };
    src.start(0, startSec, segDuration);

    const tick = (): void => {
      if (!previewCtxRef.current) return;
      const elapsed = previewCtxRef.current.currentTime - startedAtCtx;
      const currentPos = startSec + elapsed;
      if (currentPos >= endSec) {
        stopPreview();
        return;
      }
      setPlayheadSec(currentPos);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const clientXToSeconds = (clientX: number): number => {
    const el = containerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return Number((ratio * duration).toFixed(1));
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!dragModeRef.current || disabled) return;
    const sec = clientXToSeconds(e.clientX);
    if (dragModeRef.current === 'start') {
      const clamped = Math.min(sec, Math.max(0, endSec - 0.5));
      onChangeRange(clamped, endSec);
    } else {
      const clamped = Math.max(sec, Math.min(duration, startSec + 0.5));
      onChangeRange(startSec, clamped);
    }
  };

  const startPct = (startSec / duration) * 100;
  const endPct = (endSec / duration) * 100;
  const hlStartPct = highlightRangeSec
    ? Math.max(startPct, Math.min(endPct, (highlightRangeSec.startSec / duration) * 100))
    : null;
  const hlEndPct = highlightRangeSec
    ? Math.max(startPct, Math.min(endPct, (highlightRangeSec.endSec / duration) * 100))
    : null;
  const playheadPct = playheadSec !== null ? (playheadSec / duration) * 100 : null;
  const isTrimmed = startSec > 0.05 || endSec < duration - 0.05;

  return (
    <div className="p-3 rounded border border-border-subtle bg-bg-secondary space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => void togglePreview()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-accent-cyan/45 bg-accent-cyan/15 text-accent-cyan font-bold hover:bg-accent-cyan/25 cursor-pointer disabled:opacity-40"
          >
            {isPlayingPreview ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>{isPlayingPreview ? t('jam_stop') : t('ai_preview_fragment')}</span>
          </button>

          <div className="inline-flex items-center gap-1.5 text-fg-secondary">
            <input
              type="text"
              inputMode="decimal"
              disabled={disabled}
              value={startText}
              onChange={(e) => setStartText(e.target.value)}
              onBlur={commitStartInput}
              onKeyDown={(e) => handleInputKeyDown(e, commitStartInput)}
              aria-label="Start seconds"
              className="w-14 px-1.5 py-0.5 rounded border border-border-subtle bg-bg-primary text-center font-bold text-accent-green outline-none focus:border-accent-green"
            />
            <span>s —</span>
            <input
              type="text"
              inputMode="decimal"
              disabled={disabled}
              value={endText}
              onChange={(e) => setEndText(e.target.value)}
              onBlur={commitEndInput}
              onKeyDown={(e) => handleInputKeyDown(e, commitEndInput)}
              aria-label="End seconds"
              className="w-14 px-1.5 py-0.5 rounded border border-border-subtle bg-bg-primary text-center font-bold text-accent-orange outline-none focus:border-accent-orange"
            />
            <span>
              s ({t('ai_selected_duration')}: {formatSecondsTag(endSec - startSec)})
            </span>
          </div>
        </div>

        {isTrimmed && !disabled && (
          <button
            type="button"
            onClick={() => {
              stopPreview();
              const fullEnd = Number(duration.toFixed(1));
              onChangeRange(0, fullEnd);
              onCommitRange?.(0, fullEnd);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-border-subtle bg-bg-primary text-fg-muted hover:text-accent-cyan cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{t('ai_reset_trim')}</span>
          </button>
        )}
      </div>

      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerUp={() => {
          if (dragModeRef.current !== null) {
            dragModeRef.current = null;
            onCommitRange?.(startSec, endSec);
          }
        }}
        onPointerCancel={() => {
          dragModeRef.current = null;
        }}
        className="relative h-20 w-full rounded border border-border-subtle bg-bg-primary select-none overflow-hidden touch-none"
      >
        <div className="absolute inset-0 flex items-center justify-between gap-[1px] px-1.5 pointer-events-none">
          {peaks.map((amp, idx) => {
            const barPct = ((idx + 0.5) / peaks.length) * 100;
            const inRange = barPct >= startPct && barPct <= endPct;
            const inPreviewWindow =
              inRange &&
              hlStartPct !== null &&
              hlEndPct !== null &&
              barPct >= hlStartPct &&
              barPct <= hlEndPct;

            let barColor = 'bg-fg-muted/25';
            if (inPreviewWindow) barColor = 'bg-accent-purple';
            else if (inRange) barColor = 'bg-accent-cyan';

            return (
              <div
                key={`wave-bar-${idx}`}
                style={{ height: `${Math.round(amp * 86)}%` }}
                className={`flex-1 rounded-full transition-colors ${barColor}`}
              />
            );
          })}
        </div>

        <div
          style={{ width: `${startPct}%` }}
          className="absolute top-0 bottom-0 left-0 bg-black/45 pointer-events-none"
        />
        <div
          style={{ width: `${Math.max(0, 100 - endPct)}%` }}
          className="absolute top-0 bottom-0 right-0 bg-black/45 pointer-events-none"
        />

        {playheadPct !== null && (
          <div
            style={{ left: `${playheadPct}%` }}
            className="absolute top-0 bottom-0 w-0.5 bg-accent-yellow pointer-events-none z-20"
          />
        )}

        <div
          role="slider"
          aria-label="Start trim"
          aria-valuemin={0}
          aria-valuemax={endSec}
          aria-valuenow={startSec}
          tabIndex={0}
          onPointerDown={(e) => {
            if (disabled) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragModeRef.current = 'start';
          }}
          style={{ left: `calc(${startPct}% - 7px)` }}
          className="absolute top-0 bottom-0 w-3.5 bg-accent-green/90 hover:bg-accent-green border-x border-bg-primary cursor-ew-resize z-10 flex items-center justify-center"
        >
          <span className="w-0.5 h-6 bg-bg-primary rounded" />
        </div>

        <div
          role="slider"
          aria-label="End trim"
          aria-valuemin={startSec}
          aria-valuemax={duration}
          aria-valuenow={endSec}
          tabIndex={0}
          onPointerDown={(e) => {
            if (disabled) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragModeRef.current = 'end';
          }}
          style={{ left: `calc(${endPct}% - 7px)` }}
          className="absolute top-0 bottom-0 w-3.5 bg-accent-orange/90 hover:bg-accent-orange border-x border-bg-primary cursor-ew-resize z-10 flex items-center justify-center"
        >
          <span className="w-0.5 h-6 bg-bg-primary rounded" />
        </div>
      </div>
    </div>
  );
}
