import { type ReactNode, useState } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { parseCustomScaleTokens } from '../theory/scale-playback';

interface CustomScaleFormProps {
  onSaved: (newScaleId: string) => void;
}

/**
 * Отображает форму создания пользовательской гаммы (по интервалам или полутонам) с описанием для всплывающей подсказки.
 */
export function CustomScaleForm({ onSaved }: CustomScaleFormProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const addCustomScale = useAppStore((s) => s.addCustomScale);
  const { t } = createTranslator(locale);

  const [nameInput, setNameInput] = useState('');
  const [intervalsInput, setIntervalsInput] = useState('1P 2M 3m 4P 5P 6M 7m');
  const [descInput, setDescInput] = useState('');
  const [errorHint, setErrorHint] = useState(false);

  const handleSave = (): void => {
    const parsedIntervals = parseCustomScaleTokens(intervalsInput);
    if (parsedIntervals.length < 3) {
      setErrorHint(true);
      return;
    }

    const finalName = nameInput.trim() || parsedIntervals.join(' ');
    const newId = `user-scale-${crypto.randomUUID()}`;
    addCustomScale({
      id: newId,
      name: finalName,
      intervals: parsedIntervals,
      description: descInput.trim() || undefined,
    });

    setNameInput('');
    setDescInput('');
    setErrorHint(false);
    onSaved(newId);
  };

  return (
    <div className="p-2.5 rounded border border-accent-purple/40 bg-bg-primary space-y-2 font-code text-xs">
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={nameInput}
          onChange={(e) => setNameInput(e.target.value)}
          placeholder={t('scales_custom_name_placeholder')}
          className="flex-1 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-secondary text-fg-primary outline-none focus:border-accent-purple"
        />
        <input
          type="text"
          value={intervalsInput}
          onChange={(e) => {
            setIntervalsInput(e.target.value);
            if (errorHint) setErrorHint(false);
          }}
          placeholder={t('scales_custom_intervals_placeholder')}
          className={`flex-1 px-2.5 py-1.5 rounded border bg-bg-secondary text-accent-cyan font-bold outline-none ${
            errorHint ? 'border-accent-red' : 'border-border-subtle focus:border-accent-cyan'
          }`}
        />
      </div>

      {errorHint && (
        <p className="text-[11px] text-accent-red">{t('scales_custom_invalid_hint')}</p>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={descInput}
          onChange={(e) => setDescInput(e.target.value)}
          placeholder={t('keys_custom_desc_placeholder')}
          className="flex-1 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-secondary text-fg-secondary outline-none focus:border-accent-cyan"
        />
        <button
          type="button"
          disabled={!intervalsInput.trim()}
          onClick={handleSave}
          className="px-3 py-1.5 rounded bg-accent-purple text-bg-primary font-bold hover:opacity-90 cursor-pointer disabled:opacity-40 shrink-0"
        >
          {t('keys_custom_save_btn')}
        </button>
      </div>
    </div>
  );
}
