import {
  ChevronLeft,
  ChevronRight,
  HardDrive,
  Lightbulb,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ALL_CHANGELOG_RELEASES, getCurrentReleaseChangelog } from '../assets/changelog';
import { getTipOfTheDay } from '../data/uke-tips';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';

/**
 * Отображает информационные карточки на странице «Обзор»: чэнджлог новой версии, совет дня, автономность и PWA.
 */
export function DashboardInfoBanners(): ReactNode {
  const hasHydrated = useAppStore((s) => s.hasHydrated);
  const locale = useAppStore((s) => s.locale);
  const dismissedOfflineHint = useAppStore((s) => s.dismissedOfflineHint);
  const dismissedPwaHint = useAppStore((s) => s.dismissedPwaHint);
  const dismissedTipOfTheDay = useAppStore((s) => s.dismissedTipOfTheDay);
  const seenChangelogVersion = useAppStore((s) => s.seenChangelogVersion);
  const dismissOfflineHint = useAppStore((s) => s.dismissOfflineHint);
  const dismissPwaHint = useAppStore((s) => s.dismissPwaHint);
  const setDismissedTipOfTheDay = useAppStore((s) => s.setDismissedTipOfTheDay);
  const setSeenChangelogVersion = useAppStore((s) => s.setSeenChangelogVersion);

  const { t } = createTranslator(locale);
  const latestRelease = useMemo(() => getCurrentReleaseChangelog(), []);
  const [releaseIdx, setReleaseIdx] = useState(0);
  const viewedRelease = ALL_CHANGELOG_RELEASES.at(releaseIdx) ?? latestRelease;
  const tipOfDay = useMemo(() => getTipOfTheDay(), []);

  const [hideOfflineSession, setHideOfflineSession] = useState(false);
  const [hidePwaSession, setHidePwaSession] = useState(false);
  const [hideTipSession, setHideTipSession] = useState(false);
  const [neverShowOffline, setNeverShowOffline] = useState(false);
  const [neverShowPwa, setNeverShowPwa] = useState(false);
  const [neverShowTip, setNeverShowTip] = useState(false);

  if (!hasHydrated) {
    return null;
  }

  const showChangelogCard = seenChangelogVersion !== latestRelease.version;
  const showTipCard = !dismissedTipOfTheDay && !hideTipSession;
  const showOfflineCard = !dismissedOfflineHint && !hideOfflineSession;
  const showPwaCard = !dismissedPwaHint && !hidePwaSession;

  if (!showChangelogCard && !showTipCard && !showOfflineCard && !showPwaCard) {
    return null;
  }

  const releaseItems = locale === 'ru' ? viewedRelease.ru : viewedRelease.en;
  const newVersionTitle =
    releaseIdx === 0
      ? locale === 'ru'
        ? `Новая версия v${viewedRelease.version}`
        : `New Version v${viewedRelease.version}`
      : locale === 'ru'
        ? `Версия v${viewedRelease.version}`
        : `Version v${viewedRelease.version}`;

  const canGoNewer = releaseIdx > 0;
  const canGoOlder = releaseIdx < ALL_CHANGELOG_RELEASES.length - 1;

  return (
    <div className="space-y-4">
      {(showChangelogCard || showTipCard) && (
        <div
          className={`grid grid-cols-1 ${showChangelogCard && showTipCard ? 'lg:grid-cols-2' : ''} gap-4`}
        >
          {showChangelogCard && (
            <section className="p-4 rounded border border-accent-green/45 bg-bg-secondary flex flex-col justify-between gap-3 font-code text-xs">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-accent-green font-bold">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{newVersionTitle}</span>
                  </div>
                  <button
                    type="button"
                    title={t('hint_close')}
                    onClick={() => setSeenChangelogVersion(latestRelease.version)}
                    className="p-1 rounded text-fg-muted hover:text-accent-red cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <ul className="list-disc list-inside text-fg-secondary leading-relaxed text-[11px] space-y-1">
                  {releaseItems.map((line, idx) => (
                    <li key={`chg-${idx}`}>{line}</li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border-subtle/60">
                {ALL_CHANGELOG_RELEASES.length > 1 ? (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!canGoOlder}
                      onClick={() =>
                        setReleaseIdx((i) => Math.min(ALL_CHANGELOG_RELEASES.length - 1, i + 1))
                      }
                      title={locale === 'ru' ? 'Предыдущая версия' : 'Older release'}
                      className="p-1 rounded border border-border-subtle bg-bg-tertiary text-fg-primary hover:border-accent-green cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canGoNewer}
                      onClick={() => setReleaseIdx((i) => Math.max(0, i - 1))}
                      title={locale === 'ru' ? 'Более новая версия' : 'Newer release'}
                      className="p-1 rounded border border-border-subtle bg-bg-tertiary text-fg-primary hover:border-accent-green cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={() => setSeenChangelogVersion(latestRelease.version)}
                  className="px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary text-[11px] text-fg-primary hover:border-accent-green cursor-pointer"
                >
                  {t('hint_close')}
                </button>
              </div>
            </section>
          )}

          {showTipCard && (
            <section className="p-4 rounded border border-accent-orange/45 bg-bg-secondary flex flex-col justify-between gap-3 font-code text-xs">
              <div className="flex items-start gap-2.5">
                <span className="p-1.5 rounded bg-accent-orange/15 text-accent-orange shrink-0 mt-0.5">
                  <Lightbulb className="w-4 h-4" />
                </span>
                <p className="text-fg-secondary leading-relaxed text-[11px] flex-1">
                  {locale === 'ru' ? tipOfDay.ru : tipOfDay.en}
                </p>
                <button
                  type="button"
                  title={t('hint_close')}
                  onClick={() => {
                    if (neverShowTip) setDismissedTipOfTheDay(true);
                    setHideTipSession(true);
                  }}
                  className="p-1 rounded text-fg-muted hover:text-accent-red cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border-subtle/60">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-fg-muted hover:text-fg-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={neverShowTip}
                    onChange={(e) => setNeverShowTip(e.target.checked)}
                    className="accent-accent-orange cursor-pointer"
                  />
                  <span>{t('hint_dont_show_again')}</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (neverShowTip) setDismissedTipOfTheDay(true);
                    setHideTipSession(true);
                  }}
                  className="px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary text-[11px] text-fg-primary hover:border-accent-orange cursor-pointer"
                >
                  {t('hint_close')}
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {(showOfflineCard || showPwaCard) && (
        <div
          className={`grid grid-cols-1 ${showOfflineCard && showPwaCard ? 'lg:grid-cols-2' : ''} gap-4`}
        >
          {showOfflineCard && (
            <section className="p-4 rounded border border-accent-cyan/40 bg-bg-secondary flex flex-col justify-between gap-3 font-code text-xs">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-accent-cyan font-bold">
                    <HardDrive className="w-4 h-4 shrink-0" />
                    <span>{t('hint_offline_title')}</span>
                  </div>
                  <button
                    type="button"
                    title={t('hint_close')}
                    onClick={() => {
                      if (neverShowOffline) dismissOfflineHint();
                      setHideOfflineSession(true);
                    }}
                    className="p-1 rounded text-fg-muted hover:text-accent-red cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-fg-secondary leading-relaxed text-[11px]">
                  {t('hint_offline_body')}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border-subtle/60">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-fg-muted hover:text-fg-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={neverShowOffline}
                    onChange={(e) => setNeverShowOffline(e.target.checked)}
                    className="accent-accent-cyan cursor-pointer"
                  />
                  <span>{t('hint_dont_show_again')}</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (neverShowOffline) dismissOfflineHint();
                    setHideOfflineSession(true);
                  }}
                  className="px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary text-[11px] text-fg-primary hover:border-accent-cyan cursor-pointer"
                >
                  {t('hint_close')}
                </button>
              </div>
            </section>
          )}

          {showPwaCard && (
            <section className="p-4 rounded border border-accent-purple/40 bg-bg-secondary flex flex-col justify-between gap-3 font-code text-xs">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-accent-green font-bold">
                    <Smartphone className="w-4 h-4 shrink-0" />
                    <span>{t('hint_pwa_title')}</span>
                  </div>
                  <button
                    type="button"
                    title={t('hint_close')}
                    onClick={() => {
                      if (neverShowPwa) dismissPwaHint();
                      setHidePwaSession(true);
                    }}
                    className="p-1 rounded text-fg-muted hover:text-accent-red cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-fg-secondary leading-relaxed text-[11px] space-y-0.5">
                  {t('hint_pwa_body')
                    .split('\n')
                    .map((line, idx) => (
                      <div key={`pwa-line-${idx}`}>{line}</div>
                    ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border-subtle/60">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-fg-muted hover:text-fg-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={neverShowPwa}
                    onChange={(e) => setNeverShowPwa(e.target.checked)}
                    className="accent-accent-purple cursor-pointer"
                  />
                  <span>{t('hint_dont_show_again')}</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (neverShowPwa) dismissPwaHint();
                    setHidePwaSession(true);
                  }}
                  className="px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary text-[11px] text-fg-primary hover:border-accent-purple cursor-pointer"
                >
                  {t('hint_close')}
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
