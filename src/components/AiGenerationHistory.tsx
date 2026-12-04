import { Download, Trash2 } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';

/**
 * Декодирует строку Base64 обратно в Uint8Array для скачивания .mid файла.
 */
export function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Запускает скачивание сгенерированного MIDI-файла в браузере.
 */
export function triggerMidiDownload(bytes: Uint8Array, sourceFileName: string): void {
  const cleanName = sourceFileName.replace(/\.mid$/i, '') || 'transcribed';
  const strictBytes = new Uint8Array(bytes);
  const blob = new Blob(Array.of(strictBytes), { type: 'audio/midi' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${cleanName}.mid`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Сокращает базовое имя файла до 25 символов с «..», сохраняя отрезок времени и настройки генерации в конце.
 */
function formatCompactHistoryName(fullFileName: string): string {
  const suffixMatch = fullFileName.match(/(\s+\[[^\]]+\])?(\s+\([^)]+\))$/);
  if (!suffixMatch) {
    return fullFileName.length > 25 ? `${fullFileName.slice(0, 25)}..` : fullFileName;
  }
  const suffix = suffixMatch[0];
  const basePart = fullFileName.slice(0, fullFileName.length - suffix.length);
  if (basePart.length <= 25) {
    return fullFileName;
  }
  return `${basePart.slice(0, 25)}..${suffix}`;
}

/**
 * Отображает список предыдущих MIDI-генераций с отложенным удалением и кнопкой массовой очистки.
 */
export function AiGenerationHistory(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const aiGenerations = useAppStore((s) => s.aiGenerations);
  const deleteAiGeneration = useAppStore((s) => s.deleteAiGeneration);
  const clearAiGenerations = useAppStore((s) => s.clearAiGenerations);
  const { t } = createTranslator(locale);

  const [pendingDeletes, setPendingDeletes] = useState<Record<string, number>>({});
  const [collapsingIds, setCollapsingIds] = useState<Record<string, boolean>>({});
  const [clearAllSecondsLeft, setClearAllSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    const activeIds = Object.keys(pendingDeletes);
    if (activeIds.length === 0) return;

    const timer = window.setInterval(() => {
      setPendingDeletes((prev) => {
        const next: Record<string, number> = {};
        const finished: string[] = [];
        for (const [id, sec] of Object.entries(prev)) {
          if (sec <= 1) finished.push(id);
          else next[id] = sec - 1;
        }
        if (finished.length > 0) {
          setCollapsingIds((c) => {
            const copy = { ...c };
            for (const fid of finished) copy[fid] = true;
            return copy;
          });
          window.setTimeout(() => {
            for (const fid of finished) deleteAiGeneration(fid);
            setCollapsingIds((c) => {
              const copy = { ...c };
              for (const fid of finished) delete copy[fid];
              return copy;
            });
          }, 280);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [pendingDeletes, deleteAiGeneration]);

  useEffect(() => {
    if (clearAllSecondsLeft === null) return;

    const timer = window.setInterval(() => {
      setClearAllSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearAiGenerations();
          setPendingDeletes({});
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [clearAllSecondsLeft, clearAiGenerations]);

  if (aiGenerations.length === 0) {
    return null;
  }

  return (
    <div className="p-4 rounded border border-border-subtle bg-bg-primary space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-accent-cyan">
          {t('ai_history_title')} ({aiGenerations.length})
        </h3>

        {clearAllSecondsLeft !== null ? (
          <button
            type="button"
            onClick={() => setClearAllSecondsLeft(null)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-accent-red/50 bg-accent-red/15 text-accent-red font-semibold hover:underline cursor-pointer"
          >
            <span>
              {t('ai_all_deleted')} {t('viewer_undo_delete')} ({clearAllSecondsLeft})
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setClearAllSecondsLeft(5)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-bg-secondary text-fg-muted hover:text-accent-red hover:border-accent-red/50 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('ai_clear_all')}</span>
          </button>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        {aiGenerations.map((item) => {
          const secLeft = pendingDeletes[item.id];
          const isPending = secLeft !== undefined;
          const isCollapsing = collapsingIds[item.id] === true;
          const tooltipText = item.settingsTooltip
            ? `${item.fileName}\n${item.settingsTooltip}`
            : `${item.fileName} (${item.channelMode})`;

          return (
            <div
              key={item.id}
              className={`w-full transition-all duration-300 ${
                isCollapsing
                  ? 'max-h-0 opacity-0 overflow-hidden my-0 py-0'
                  : 'max-h-16 opacity-100'
              }`}
            >
              <div
                className={`w-full flex items-center justify-between px-3 py-2 rounded border ${
                  isPending || clearAllSecondsLeft !== null
                    ? 'border-border-subtle/50 bg-bg-secondary/40 text-fg-muted opacity-65'
                    : 'border-border-subtle bg-bg-secondary text-fg-primary'
                }`}
              >
                {isPending ? (
                  <div className="w-full flex items-center justify-between gap-2">
                    <span>{t('ai_result_deleted')}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDeletes((prev) => {
                          const copy = { ...prev };
                          delete copy[item.id];
                          return copy;
                        })
                      }
                      className="text-accent-red/80 hover:text-accent-red font-semibold hover:underline cursor-pointer"
                    >
                      {t('viewer_undo_delete')} ({secLeft})
                    </button>
                  </div>
                ) : (
                  <>
                    <div data-tip={tooltipText} className="min-w-0 flex-1 pr-2 cursor-help">
                      <div className="truncate text-fg-muted">
                        <span className="font-bold text-accent-cyan">
                          {formatCompactHistoryName(item.fileName)}
                        </span>{' '}
                        <span>
                          ({item.notesCount} {t('ai_notes_word')} · {item.durationSec}s ·{' '}
                          {item.channelMode})
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          triggerMidiDownload(base64ToUint8(item.midiBase64), item.fileName)
                        }
                        title={t('ai_download_midi')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-accent-green/40 bg-accent-green/10 text-accent-green hover:bg-accent-green/20 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>.mid</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeletes((prev) => ({ ...prev, [item.id]: 5 }))}
                        title="Удалить"
                        className="p-1 text-fg-muted hover:text-accent-red cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
