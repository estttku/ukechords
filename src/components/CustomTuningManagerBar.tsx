import { Note } from '@tonaljs/tonal';
import { Check, ChevronDown, ChevronUp, Trash2, Volume2, X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { getNoteMidiCached, midiToFrequency } from '../theory/fretboard-math';
import type { CustomTuningItem, TuningId } from '../types/music';

interface CustomTuningManagerBarProps {
  isCreating: boolean;
  editingTuning: CustomTuningItem | null;
  initialStrings: readonly [string, string, string, string];
  previousTuningId: TuningId;
  onCloseCreate: () => void;
}

/**
 * Формирует читаемую подпись по нотам струн (например, "G4-C4-E4-A4").
 */
function formatStringsLabel(strings: readonly [string, string, string, string]): string {
  return strings.join('-');
}

/**
 * Панель создания, редактирования и удаления пользовательского строя.
 */
export function CustomTuningManagerBar({
  isCreating,
  editingTuning,
  initialStrings,
  previousTuningId,
  onCloseCreate,
}: CustomTuningManagerBarProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const addCustomTuning = useAppStore((s) => s.addCustomTuning);
  const updateCustomTuning = useAppStore((s) => s.updateCustomTuning);
  const removeCustomTuning = useAppStore((s) => s.removeCustomTuning);
  const setCustomStrings = useAppStore((s) => s.setCustomStrings);
  const setTuningId = useAppStore((s) => s.setTuningId);
  const { t } = createTranslator(locale);

  const isOpen = isCreating || editingTuning !== null;

  const [draftStrings, setDraftStrings] =
    useState<readonly [string, string, string, string]>(initialStrings);
  const [nameInput, setNameInput] = useState<string>('');
  const prevSessionRef = useRef<string | null>(null);

  useEffect(() => {
    const sessionKey = editingTuning ? `edit:${editingTuning.id}` : isCreating ? 'create' : null;

    if (sessionKey === prevSessionRef.current) {
      return;
    }
    prevSessionRef.current = sessionKey;

    if (editingTuning) {
      const notesLabel = formatStringsLabel(editingTuning.strings);
      setDraftStrings(editingTuning.strings);
      setNameInput(editingTuning.name === notesLabel ? '' : editingTuning.name);
      setCustomStrings(editingTuning.strings);
      setTuningId('custom');
      return;
    }
    if (isCreating) {
      setDraftStrings(initialStrings);
      setNameInput('');
      setCustomStrings(initialStrings);
      setTuningId('custom');
    }
  }, [isCreating, editingTuning, initialStrings, setCustomStrings, setTuningId]);

  if (!isOpen) {
    return null;
  }

  /**
   * Сдвигает высоту выбранной струны на ±1 полутон в диапазоне укулеле (C3..E5).
   */
  const shiftString = (stringIndex: number, delta: number): void => {
    const currentNote = draftStrings.at(stringIndex) ?? 'C4';
    const currentMidi = getNoteMidiCached(currentNote);
    const nextMidi = Math.max(48, Math.min(76, currentMidi + delta));
    const nextNote = Note.fromMidiSharps(nextMidi);

    const updated = Array.from(draftStrings);
    updated[stringIndex] = nextNote;
    const nextTuple = updated as unknown as readonly [string, string, string, string];
    setDraftStrings(nextTuple);
    setCustomStrings(nextTuple);
    setTuningId('custom');
    void ukuleleSynth.playFrequency(midiToFrequency(nextMidi), 0, 0.3);
  };

  const handleSave = (): void => {
    const finalName = nameInput.trim() || formatStringsLabel(draftStrings);
    if (editingTuning) {
      updateCustomTuning({
        id: editingTuning.id,
        name: finalName,
        strings: draftStrings,
      });
    } else {
      addCustomTuning({
        id: crypto.randomUUID(),
        name: finalName,
        strings: draftStrings,
      });
    }
    onCloseCreate();
  };

  const handleDelete = (): void => {
    if (!editingTuning) return;
    removeCustomTuning(editingTuning.id);
    onCloseCreate();
  };

  const handleCancel = (): void => {
    setTuningId(previousTuningId);
    onCloseCreate();
  };

  return (
    <div className="no-print border-t border-border-subtle/70 bg-bg-primary/90">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-center gap-3 font-code text-xs">
        <span className="text-accent-orange font-semibold">
          {editingTuning ? t('custom_tuning_edit_title') : t('custom_tuning_title')}:
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {draftStrings.map((note, idx) => (
            <div
              key={`new-tuning-str-${idx}`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border-subtle bg-bg-secondary"
            >
              <span className="text-[10px] text-fg-muted">#{4 - idx}</span>
              <button
                type="button"
                onClick={() => shiftString(idx, -1)}
                title="-1 полутон"
                className="p-0.5 text-fg-secondary hover:text-accent-cyan cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  void ukuleleSynth.playFrequency(midiToFrequency(getNoteMidiCached(note)), 0, 0.3)
                }
                title={t('tuner_hint_tone')}
                className="w-12 inline-flex items-center justify-center gap-1 font-bold text-accent-cyan cursor-pointer shrink-0"
              >
                <span className="w-6 text-center">{note}</span>
                <Volume2 className="w-3 h-3 text-accent-green shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => shiftString(idx, 1)}
                title="+1 полутон"
                className="p-0.5 text-fg-secondary hover:text-accent-cyan cursor-pointer"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={t('custom_tuning_name_placeholder')}
            className="w-36 sm:w-44 px-2.5 py-1 rounded border border-border-subtle bg-bg-secondary text-fg-primary outline-none focus:border-accent-cyan"
          />

          {editingTuning && (
            <button
              type="button"
              onClick={handleDelete}
              data-tip={t('custom_tuning_delete')}
              aria-label={t('custom_tuning_delete')}
              className="p-1.5 rounded border border-border-subtle bg-bg-secondary text-fg-secondary hover:text-accent-red hover:border-accent-red cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-accent-green text-bg-primary font-bold hover:opacity-90 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{t('custom_tuning_save')}</span>
          </button>

          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-bg-secondary text-fg-secondary hover:text-accent-red hover:border-accent-red cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t('custom_tuning_cancel')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
