import { ExternalLink, Scale, X } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { APP_VERSION } from '../assets/changelog';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';

interface LicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Отображает модальное окно с информацией об авторе, репозитории и лицензии GNU AGPLv3.
 */
export function LicenseModal({ isOpen, onClose }: LicenseModalProps): ReactNode {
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

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4 sm:p-8 flex items-start justify-center"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-2xl rounded border border-border-strong bg-bg-secondary p-5 shadow-xl space-y-4 font-code text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2 text-accent-purple font-bold text-sm">
            <Scale className="w-4 h-4" />
            <span>{t('license_title')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Закрыть (Esc)"
            className="p-1 rounded text-fg-muted hover:text-accent-red cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-fg-primary leading-relaxed">
          <div className="p-3 rounded border border-border-subtle bg-bg-primary space-y-1.5">
            <div>
              <span className="text-fg-muted">Project:</span>{' '}
              <strong className="text-accent-cyan">&lt;UkeChords/&gt; v{APP_VERSION}</strong>
            </div>
            <div>
              <span className="text-fg-muted">Author:</span>{' '}
              <strong className="text-accent-orange">estttku</strong>
            </div>
            <div>
              <span className="text-fg-muted">License:</span>{' '}
              <strong className="text-accent-green">
                GNU Affero General Public License v3.0 (AGPL-3.0)
              </strong>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-fg-muted">Repository:</span>
              <a
                href="https://github.com/estttku/ukechords"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-accent-purple hover:underline"
              >
                <span>https://github.com/estttku/ukechords</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <p className="text-fg-secondary">
            {locale === 'ru'
              ? 'Данное программное обеспечение является свободным и распространяется на условиях лицензии GNU AGPLv3. Вы можете свободно изучать, модифицировать и распространять исходный код при сохранении открытости производных работ.'
              : 'This program is free software licensed under the GNU AGPLv3. You may study, modify, and redistribute the source code under the same copyleft terms.'}
          </p>

          <div className="p-3 rounded border border-accent-cyan/30 bg-bg-primary text-fg-secondary space-y-1.5">
            <div className="text-accent-cyan font-bold">
              {locale === 'ru' ? 'Автономная работа без интернета' : 'Offline Single-File Usage'}
            </div>
            <p>
              {locale === 'ru'
                ? 'Вы можете просто сохранить эту страницу как единый HTML-файл (Ctrl + S → «Веб-страница, только HTML») на компьютер, флешку или смартфон и открывать её локально в любом браузере. Приложению не требуется подключение к интернету — синтезатор звука, тюнер, база аккордов, ваши песни и всё остальное — полностью работает офлайн.'
                : 'You can save this page as a single standalone HTML file (Ctrl + S → "Webpage, HTML Only") to your computer, USB drive, or smartphone and open it locally in any browser. No internet connection is required — the audio synth, tuner, chord engine, your saved songs, and everything else work 100% offline.'}
            </p>
            <p className="text-fg-muted">
              {locale === 'ru'
                ? 'Учитывайте, что при запуске сохранённого файла у вас останется именно та версия, которую вы скачали: если выйдет новая версия, вы об этом не узнаете и новые функции или исправления у вас не появятся. Время от времени заходите на сайт и проверяйте номер версии — он написан в левом верхнем углу после названия <UkeChords/>.'
                : 'Please note that when running a saved HTML file, you will stay on the exact version you downloaded and will not automatically receive new features or bug fixes. Visit the website from time to time and check the version number shown in the top-left corner right after <UkeChords/>.'}
            </p>
          </div>

          <div className="pt-2 border-t border-border-subtle">
            <div className="text-fg-muted mb-1">
              {locale === 'ru'
                ? 'Используемые библиотеки (совместимы с GNU AGPLv3):'
                : 'Open-Source Dependencies (AGPL-3.0 Compatible):'}
            </div>
            <ul className="text-fg-secondary space-y-0.5 text-[11px]">
              <li>• React & React DOM — MIT License</li>
              <li>• @tonaljs/tonal — MIT License</li>
              <li>• Zustand & idb-keyval — MIT / Apache-2.0 License</li>
              <li>• Tailwind CSS & Lucide Icons — MIT / ISC License</li>
              <li>• Zod & smol-toml — MIT License</li>
              <li>
                • @spotify/basic-pitch (Copyright 2022 Spotify AB) & TensorFlow.js — Apache-2.0
                License
              </li>
            </ul>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-accent-purple text-bg-primary font-bold hover:opacity-90 cursor-pointer"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
