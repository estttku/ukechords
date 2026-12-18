import { Keyboard, X } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Отображает модальное окно со списком всех горячих клавиш приложения.
 */
export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const rows = Array.of(
    {
      keys: 'Alt + K',
      descRu: 'Открыть или закрыть командную палитру быстрого поиска аккордов и вкладок',
      descEn: 'Toggle Command Palette for quick chord and module search',
    },
    {
      keys: '1 — 9, 0',
      descRu: 'Быстрое переключение между 10 модулями утилиты (вне полей ввода)',
      descEn: 'Switch between the 10 workspace modules (outside text inputs)',
    },
    {
      keys: 'Space (Пробел)',
      descRu: 'Прослушать выбранный аккорд в Справочнике (вне полей ввода)',
      descEn: 'Play currently selected chord in Chord Library (outside text inputs)',
    },
    {
      keys: 'Ctrl + Z / Cmd + Z',
      descRu: 'Отменить последнее изменение прогрессии во вкладке «Анализатор»',
      descEn: 'Undo last progression change in the Analyzer module',
    },
    {
      keys: 'Ctrl + Shift + Z',
      descRu: 'Вернуть отменённое изменение прогрессии во вкладке «Анализатор»',
      descEn: 'Redo reverted progression change in the Analyzer module',
    },
    {
      keys: 'Alt + S',
      descRu: 'Запустить или остановить автоскролл с текущей позиции во вкладке «Партитуры»',
      descEn: 'Toggle autoscroll from current position in Song Viewer',
    },
    {
      keys: 'Alt + R',
      descRu:
        'Установить верхнюю строку песни по центру экрана и запустить автоскролл в «Партитурах»',
      descEn: 'Center first song line on screen and start autoscroll in Song Viewer',
    },
  );

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4 sm:p-8 flex items-start justify-center"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-lg rounded border border-border-strong bg-bg-secondary p-5 shadow-xl space-y-4 font-code text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2 text-accent-cyan font-bold text-sm">
            <Keyboard className="w-4 h-4" />
            <span>{t('shortcuts_title')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-fg-muted hover:text-accent-red cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="divide-y divide-border-subtle/60">
          {rows.map((r) => (
            <li key={r.keys} className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-fg-secondary">{locale === 'ru' ? r.descRu : r.descEn}</span>
              <kbd className="px-2 py-1 rounded border border-border-strong bg-bg-primary text-accent-orange shrink-0">
                {r.keys}
              </kbd>
            </li>
          ))}
        </ul>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-accent-cyan text-bg-primary font-bold hover:opacity-90 cursor-pointer"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
