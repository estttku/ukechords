import { Fragment, type ReactNode, useState } from 'react';
import type { createTranslator, TranslationKey } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import {
  inspectVoicingBadges,
  type VoicingBadge,
  type VoicingBadgeKey,
} from '../theory/voicing-badges';

interface VoicingBadgesLineProps {
  symbol: string;
  frets: readonly [number, number, number, number];
  tuningStrings: readonly [string, string, string, string];
  t: ReturnType<typeof createTranslator>['t'];
}

const BADGE_KEY_TO_I18N: Record<VoicingBadgeKey, TranslationKey> = {
  'no-root': 'chords_badge_no_root',
  inversion: 'chords_badge_inversion',
  'no-fifth': 'chords_badge_no_fifth',
  'no-third': 'chords_badge_no_third',
  'no-seventh': 'chords_badge_no_seventh',
  'no-ninth': 'chords_badge_no_ninth',
  'no-eleventh': 'chords_badge_no_eleventh',
  'no-thirteenth': 'chords_badge_no_thirteenth',
  'no-sixth': 'chords_badge_no_sixth',
  'no-second': 'chords_badge_no_second',
  'no-fourth': 'chords_badge_no_fourth',
};

function getRawBadgeText(
  key: VoicingBadgeKey,
  t: ReturnType<typeof createTranslator>['t'],
): string {
  return t(BADGE_KEY_TO_I18N[key]).replace(/^\[|\]$/g, '');
}

function getBadgeToneClass(tone: VoicingBadge['tone']): string {
  switch (tone) {
    case 'orange':
      return 'text-accent-orange';
    case 'cyan':
      return 'text-accent-cyan';
    case 'purple':
      return 'text-accent-purple';
    case 'pink':
      return 'text-accent-pink';
    case 'yellow':
      return 'text-accent-yellow';
    case 'green':
      return 'text-accent-green';
    case 'teal':
      return 'text-accent-teal';
  }
}

/**
 * Отображает бейджи аппликатуры в строгом порядке теории музыки с раскрытием дополнительных интервалов по клику.
 */
export function VoicingBadgesLine({
  symbol,
  frets,
  tuningStrings,
  t,
}: VoicingBadgesLineProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const [expanded, setExpanded] = useState(false);

  const badges = inspectVoicingBadges(symbol, frets, tuningStrings);
  if (badges.length === 0) {
    return null;
  }

  const hasOverflow = badges.length > 3;
  const visibleBadges = hasOverflow && !expanded ? badges.slice(0, 3) : badges;
  const fullTooltip = `[${badges.map((b) => getRawBadgeText(b.key, t)).join(', ')}]${
    hasOverflow && !expanded
      ? locale === 'ru'
        ? ' (нажмите, чтобы раскрыть все)'
        : ' (click to expand all)'
      : ''
  }`;

  return (
    <div
      data-tip={fullTooltip}
      onClick={(e) => {
        if (hasOverflow) {
          e.stopPropagation();
          setExpanded((prev) => !prev);
        }
      }}
      className={`font-code text-[11px] leading-snug text-center text-fg-muted break-words ${
        hasOverflow ? 'cursor-pointer hover:text-fg-primary' : 'cursor-help'
      }`}
    >
      <span>[</span>
      {visibleBadges.map((badge, idx) => (
        <Fragment key={`${badge.key}-${badge.intervalCode}`}>
          {idx > 0 && <span>, </span>}
          <span className={getBadgeToneClass(badge.tone)}>{getRawBadgeText(badge.key, t)}</span>
        </Fragment>
      ))}
      {hasOverflow && !expanded && (
        <>
          <span>, </span>
          <span className="text-accent-teal font-bold">...</span>
        </>
      )}
      <span>]</span>
    </div>
  );
}
