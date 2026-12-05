import { ChevronLeft, ChevronRight, Minus, Music, Pause, Play, Plus, Wand2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { PreviewAnalysisResult } from '../audio/ai-preview-engine';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { midiToFrequency } from '../theory/fretboard-math';
import { AiSheetScoreSvg } from './AiSheetScoreSvg';

interface AiScorePreviewBoxProps {
  preview: PreviewAnalysisResult | null;
  pageStartBar: number;
  onChangePageStartBar: (nextStartBar: number) => void;
  autoTranspose: boolean;
  manualTranspose: number;
  onToggleAutoTranspose: () => void;
  onChangeManualTranspose: (nextSemitones: number) => void;
  onScrollToGenerate?: () => void;
  disabled?: boolean;
}

export const PREVIEW_BARS_PER_PAGE = 4;

/**
 * Отображает блок нотного превью на 4 такта со стрелками навигации, прослушиванием на синтезаторе укулеле, автотранспонированием и списком аккордов.
 */
export function AiScorePreviewBox({
  preview,
  pageStartBar,
  onChangePageStartBar,
  autoTranspose,
  manualTranspose,
  onToggleAutoTranspose,
  onChangeManualTranspose,
  onScrollToGenerate,
  disabled = false,
}: AiScorePreviewBoxProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  const [isPlayingSynth, setIsPlayingSynth] = useState(false);
  const [playheadOffsetSec, setPlayheadOffsetSec] = useState<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const playbackSessionIdRef = useRef<number>(0);

  const stopSynthPlayback = (): void => {
    playbackSessionIdRef.current += 1;
    ukuleleSynth.stopAllScheduled();
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsPlayingSynth(false);
    setPlayheadOffsetSec(null);
  };

  useEffect(() => {
    return () => {
      stopSynthPlayback();
    };
  }, [preview, pageStartBar]);

  const handleToggleSynthPreview = async (): Promise<void> => {
    if (isPlayingSynth) {
      stopSynthPlayback();
      return;
    }
    if (!preview) return;

    const sessionId = playbackSessionIdRef.current + 1;
    playbackSessionIdRef.current = sessionId;

    const windowStartSec = pageStartBar * preview.barDurationSec;
    const windowDurationSec = PREVIEW_BARS_PER_PAGE * preview.barDurationSec;
    const windowEndSec = windowStartSec + windowDurationSec;

    const pageNotes = preview.notes.filter(
      (n) => n.startTimeSec >= windowStartSec - 0.01 && n.startTimeSec < windowEndSec - 0.01,
    );

    const ctx = await ukuleleSynth.ensureContext();
    if (playbackSessionIdRef.current !== sessionId) return;

    const scheduleLeadSec = 0.04;
    const audioOriginTime = ctx.currentTime + scheduleLeadSec;

    for (const note of pageNotes) {
      const offsetSec = Math.max(0, note.startTimeSec - windowStartSec) + scheduleLeadSec;
      void ukuleleSynth.playFrequency(midiToFrequency(note.pitchMidi), offsetSec, 0.28);
    }

    setIsPlayingSynth(true);

    const updateCursor = (): void => {
      if (playbackSessionIdRef.current !== sessionId) return;
      const elapsedSec = ctx.currentTime - audioOriginTime;
      if (elapsedSec >= windowDurationSec) {
        stopSynthPlayback();
        return;
      }
      setPlayheadOffsetSec(Math.max(0, elapsedSec));
      rafRef.current = requestAnimationFrame(updateCursor);
    };
    rafRef.current = requestAnimationFrame(updateCursor);
  };

  const totalBars = preview?.totalBars ?? PREVIEW_BARS_PER_PAGE;
  const maxStartBar = Math.max(
    0,
    Math.floor((totalBars - 1) / PREVIEW_BARS_PER_PAGE) * PREVIEW_BARS_PER_PAGE,
  );
  const canGoPrev = preview !== null && pageStartBar > 0;
  const canGoNext = preview !== null && pageStartBar + PREVIEW_BARS_PER_PAGE < totalBars;
  const displayFrom = pageStartBar + 1;
  const displayTo = Math.min(totalBars, pageStartBar + PREVIEW_BARS_PER_PAGE);

  const shiftBadge =
    preview && preview.appliedTranspose !== 0
      ? ` (${preview.appliedTranspose > 0 ? `+${preview.appliedTranspose}` : preview.appliedTranspose})`
      : '';

  return (
    <div className="p-3 rounded border border-border-subtle bg-bg-secondary space-y-2.5">
      {/* Верхняя строка управления превью по аналогии с блоком звуковой волны */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={disabled || !preview}
            onClick={() => void handleToggleSynthPreview()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-accent-cyan/45 bg-accent-cyan/15 text-accent-cyan font-bold hover:bg-accent-cyan/25 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isPlayingSynth ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlayingSynth ? t('ai_preview_stop_synth') : t('ai_preview_play_synth')}</span>
          </button>

          {autoTranspose ? (
            <button
              type="button"
              disabled={disabled || !preview}
              onClick={onToggleAutoTranspose}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-accent-purple bg-accent-purple/20 text-accent-purple font-bold hover:bg-accent-purple/30 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>
                {t('ai_auto_transpose_btn')}
                {shiftBadge}
              </span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-border-subtle bg-bg-primary">
              <button
                type="button"
                disabled={disabled || !preview}
                onClick={onToggleAutoTranspose}
                title={t('ai_auto_transpose_btn')}
                className="px-1.5 py-0.5 rounded bg-bg-secondary text-fg-muted hover:text-accent-purple cursor-pointer disabled:opacity-40"
              >
                <Wand2 className="w-3 h-3" />
              </button>
              <span className="text-fg-muted">{t('ai_manual_transpose_label')}:</span>
              <button
                type="button"
                disabled={disabled || !preview || manualTranspose <= -12}
                onClick={() => onChangeManualTranspose(manualTranspose - 1)}
                className="p-0.5 text-fg-secondary hover:text-accent-orange cursor-pointer disabled:opacity-35"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-7 text-center font-bold text-accent-orange">
                {manualTranspose > 0 ? `+${manualTranspose}` : manualTranspose}
              </span>
              <button
                type="button"
                disabled={disabled || !preview || manualTranspose >= 12}
                onClick={() => onChangeManualTranspose(manualTranspose + 1)}
                className="p-0.5 text-fg-secondary hover:text-accent-orange cursor-pointer disabled:opacity-35"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {preview && (
          <div className="text-fg-muted font-semibold shrink-0">
            {t('ai_preview_bars_range')}:{' '}
            <strong className="text-accent-cyan">
              {displayFrom}–{displayTo}
            </strong>{' '}
            / {totalBars}
          </div>
        )}
      </div>

      {/* Список найденных уникальных аккордов всегда на новой строке под кнопками */}
      {preview && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-fg-secondary">
          <span className="text-fg-muted">{t('ai_detected_chords_label')}:</span>
          {preview.uniqueChords.length > 0 ? (
            preview.uniqueChords.map((ch) => (
              <span
                key={`found-ch-${ch}`}
                className="px-1.5 py-0.5 rounded bg-bg-primary border border-border-subtle font-bold text-accent-green"
              >
                {ch}
              </span>
            ))
          ) : (
            <span className="text-fg-muted italic">{t('ai_no_chords_detected')}</span>
          )}
        </div>
      )}

      {/* Основная область нотного стана на 4 крупных такта со стрелками по бокам */}
      {!preview ? (
        <div className="h-[140px] rounded border border-dashed border-border-subtle bg-bg-primary flex items-center justify-center gap-2 text-fg-muted px-4 text-center">
          <Music className="w-4 h-4 text-accent-purple shrink-0" />
          <span>
            {locale === 'ru' ? (
              <>
                Для построения превью запустите{' '}
                <button
                  type="button"
                  onClick={onScrollToGenerate}
                  className="text-accent-green underline hover:opacity-85 font-semibold cursor-pointer"
                >
                  распознавание нот
                </button>
              </>
            ) : (
              <>
                Run{' '}
                <button
                  type="button"
                  onClick={onScrollToGenerate}
                  className="text-accent-green underline hover:opacity-85 font-semibold cursor-pointer"
                >
                  note recognition
                </button>{' '}
                to build the score preview
              </>
            )}
          </span>
        </div>
      ) : (
        <div className="flex items-stretch gap-1.5">
          <button
            type="button"
            disabled={!canGoPrev || disabled}
            onClick={() => onChangePageStartBar(Math.max(0, pageStartBar - PREVIEW_BARS_PER_PAGE))}
            aria-label="Previous 4 bars"
            className="px-1.5 rounded border border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-cyan hover:text-accent-cyan flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex-1 min-w-0">
            <AiSheetScoreSvg
              notes={preview.notes}
              barChords={preview.barChords}
              bpm={preview.bpm}
              startBarIndex={pageStartBar}
              barsPerPage={PREVIEW_BARS_PER_PAGE}
              barDurationSec={preview.barDurationSec}
              playheadBarOffsetSec={playheadOffsetSec}
            />
          </div>

          <button
            type="button"
            disabled={!canGoNext || disabled}
            onClick={() =>
              onChangePageStartBar(Math.min(maxStartBar, pageStartBar + PREVIEW_BARS_PER_PAGE))
            }
            aria-label="Next 4 bars"
            className="px-1.5 rounded border border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-cyan hover:text-accent-cyan flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
