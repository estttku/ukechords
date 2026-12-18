import { ChevronRight, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';

interface ModuleGuideBannerProps {
  title: string;
  body: string;
  collapsed: boolean;
  onToggle: () => void;
  accentClass?: 'purple' | 'cyan' | 'orange' | 'green';
}

type GuideBlock =
  | { kind: 'paragraph'; text: string; isHeading: boolean }
  | { kind: 'list'; items: string[] };

/**
 * Группирует строки текста в последовательные абзацы и списки, сохраняя исходный порядок секций.
 */
function parseGuideBlocks(body: string): GuideBlock[] {
  const blocks: GuideBlock[] = [];
  for (const rawLine of body.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('• ')) {
      const bulletText = line.slice(2);
      const last = blocks.at(-1);
      if (last && last.kind === 'list') {
        last.items.push(bulletText);
      } else {
        blocks.push({ kind: 'list', items: Array.of(bulletText) });
      }
    } else {
      blocks.push({ kind: 'paragraph', text: line, isHeading: line.endsWith(':') });
    }
  }
  return blocks;
}

/**
 * Отображает сворачиваемый справочный блок с поворачивающимся треугольником и запоминанием состояния.
 */
export function ModuleGuideBanner({
  title,
  body,
  collapsed,
  onToggle,
  accentClass = 'purple',
}: ModuleGuideBannerProps): ReactNode {
  const hasHydrated = useAppStore((s) => s.hasHydrated);
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  if (!hasHydrated) {
    return null;
  }

  const borderStyle =
    accentClass === 'cyan'
      ? 'border-accent-cyan/40'
      : accentClass === 'orange'
        ? 'border-accent-orange/40'
        : accentClass === 'green'
          ? 'border-accent-green/40'
          : 'border-accent-purple/40';

  const textStyle =
    accentClass === 'cyan'
      ? 'text-accent-cyan'
      : accentClass === 'orange'
        ? 'text-accent-orange'
        : accentClass === 'green'
          ? 'text-accent-green'
          : 'text-accent-purple';

  const blocks = parseGuideBlocks(body);

  return (
    <section
      className={`no-print p-3.5 rounded border ${borderStyle} bg-bg-secondary font-code text-xs`}
    >
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group"
      >
        <div className={`flex items-center gap-2 font-bold ${textStyle}`}>
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{title}</span>
        </div>

        <span className="inline-flex items-center gap-1 text-[11px] text-fg-muted group-hover:text-fg-primary shrink-0">
          <span>
            {collapsed ? (locale === 'ru' ? 'Развернуть' : 'Expand') : t('guide_collapse')}
          </span>
          <ChevronRight
            className={`w-4 h-4 transition-transform duration-150 ${
              collapsed ? 'rotate-0' : 'rotate-90'
            }`}
          />
        </span>
      </button>

      {!collapsed && (
        <div className="mt-2.5 pt-2.5 border-t border-border-subtle/60 text-fg-secondary leading-relaxed text-[11px] space-y-1.5">
          {blocks.map((block, idx) =>
            block.kind === 'paragraph' ? (
              <p
                key={`mg-p-${idx}`}
                className={block.isHeading ? 'font-semibold text-accent-cyan pt-1' : ''}
              >
                {block.text}
              </p>
            ) : (
              <ul key={`mg-ul-${idx}`} className="list-disc list-inside space-y-0.5 pl-1">
                {block.items.map((item, itemIdx) => (
                  <li key={`mg-li-${itemIdx}`}>{item}</li>
                ))}
              </ul>
            ),
          )}
        </div>
      )}
    </section>
  );
}
