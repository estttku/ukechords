import { Fragment, type ReactNode } from 'react';
import type { createTranslator } from '../i18n';
import { inspectVoicingBadges, type VoicingBadge } from '../theory/voicing-badges';

interface VoicingBadgesLineProps {
  symbol: string;
  frets: readonly [number, number, number, number];
  tuningStrings: readonly [string, string, string, string];
  t: ReturnType<typeof createTranslator>['t'];
}

function getRawBadgeText(
  key: VoicingBadge['key'],
  t: ReturnType<typeof createTranslator>['t'],
): string {
  const full =
    key === 'no-root'
      ? t('chords_badge_no_root')
      : key === 'no-fifth'
        ? t('chords_badge_no_fifth')
        : t('chords_badge_inversion');
  return full.replace(/^\[|\]$/g, '');
}

/**
 * Отображает бейджи аппликатуры в общих скобках с сохранением цвета каждого пункта.
 */
export function VoicingBadgesLine({
  symbol,
  frets,
  tuningStrings,
  t,
}: VoicingBadgesLineProps): ReactNode {
  const badges = inspectVoicingBadges(symbol, frets, tuningStrings);
  if (badges.length === 0) {
    return null;
  }

  return (
    <div className="font-code text-[11px] leading-none text-center text-fg-muted">
      <span>[</span>
      {badges.map((badge, idx) => (
        <Fragment key={badge.key}>
          {idx > 0 && <span>, </span>}
          <span
            className={
              badge.tone === 'orange'
                ? 'text-accent-orange'
                : badge.tone === 'cyan'
                  ? 'text-accent-cyan'
                  : 'text-accent-purple'
            }
          >
            {getRawBadgeText(badge.key, t)}
          </span>
        </Fragment>
      ))}
      <span>]</span>
    </div>
  );
}
