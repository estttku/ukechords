import { Contrast, Frame, LayoutGrid, Maximize2, Play, Rows3 } from 'lucide-react';
import type { ReactNode } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';

interface ChordProToolbarProps {
  autoScroll: boolean;
  onToggleAutoScroll: () => void;
  scrollSpeed: number;
  onChangeScrollSpeed: (val: number) => void;
  lyricFontSize: number;
  onChangeLyricFontSize: (val: number) => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  uppercaseLyrics: boolean;
  onToggleUppercaseLyrics: () => void;
  zebraLines: boolean;
  onToggleZebraLines: () => void;
  barGrid: boolean;
  onToggleBarGrid: () => void;
  verseBlocks: boolean;
  onToggleVerseBlocks: () => void;
  onEnterFullscreen: () => void;
}

/**
 * Отображает панель инструментов чтения партитуры (работает одинаково в режимах «Автор» и «Вечеринка»).
 */
export function ChordProToolbar({
  autoScroll,
  onToggleAutoScroll,
  scrollSpeed,
  onChangeScrollSpeed,
  lyricFontSize,
  onChangeLyricFontSize,
  highContrast,
  onToggleHighContrast,
  uppercaseLyrics,
  onToggleUppercaseLyrics,
  zebraLines,
  onToggleZebraLines,
  barGrid,
  onToggleBarGrid,
  verseBlocks,
  onToggleVerseBlocks,
  onEnterFullscreen,
}: ChordProToolbarProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  return (
    <div className="pt-2.5 border-t border-border-subtle/70 flex flex-wrap items-center justify-between gap-2.5 font-code text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleAutoScroll}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer ${
            autoScroll
              ? 'border-accent-green bg-accent-green/15 text-accent-green font-semibold'
              : 'border-border-subtle bg-bg-primary text-fg-primary'
          }`}
        >
          <Play className="w-3.5 h-3.5" />
          <span>{t('viewer_autoscroll')}</span>
        </button>

        <div className="inline-flex items-center gap-1.5 bg-bg-primary border border-border-subtle rounded px-2 py-1">
          <span className="text-fg-muted text-[11px]">{t('viewer_scroll_speed')}:</span>
          <input
            type="range"
            min={1}
            max={10}
            value={scrollSpeed}
            onChange={(e) => onChangeScrollSpeed(Number(e.target.value))}
            className="w-20 accent-accent-green cursor-pointer"
          />
          <span className="text-accent-green font-bold w-4 text-center">{scrollSpeed}</span>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-bg-primary border border-border-subtle rounded px-2 py-1">
          <span className="text-fg-muted text-[11px]">{t('viewer_font_size')}:</span>
          <input
            type="range"
            min={12}
            max={26}
            value={lyricFontSize}
            onChange={(e) => onChangeLyricFontSize(Number(e.target.value))}
            className="w-20 accent-accent-cyan cursor-pointer"
          />
          <span className="text-accent-cyan font-bold w-6 text-center">{lyricFontSize}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleZebraLines}
          data-tip={t('viewer_zebra_lines')}
          aria-label={t('viewer_zebra_lines')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer ${
            zebraLines
              ? 'border-accent-cyan bg-accent-cyan/15 text-accent-cyan font-bold'
              : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-cyan'
          }`}
        >
          <Rows3 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleVerseBlocks}
          data-tip={t('viewer_verse_blocks')}
          aria-label={t('viewer_verse_blocks')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer ${
            verseBlocks
              ? 'border-accent-green bg-accent-green/15 text-accent-green font-bold'
              : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-green'
          }`}
        >
          <Frame className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleBarGrid}
          data-tip={t('viewer_bar_grid')}
          aria-label={t('viewer_bar_grid')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer ${
            barGrid
              ? 'border-accent-purple bg-accent-purple/15 text-accent-purple font-bold'
              : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-purple'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleHighContrast}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer ${
            highContrast
              ? 'border-white bg-black text-white font-bold'
              : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-cyan'
          }`}
        >
          <Contrast className="w-3.5 h-3.5" />
          <span>{t('viewer_high_contrast')}</span>
        </button>

        <button
          type="button"
          onClick={onToggleUppercaseLyrics}
          aria-label={t('viewer_uppercase_hint')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer ${
            uppercaseLyrics
              ? 'border-accent-orange bg-accent-orange/15 text-accent-orange font-bold'
              : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-orange'
          }`}
        >
          <span>A/a</span>
        </button>

        <button
          type="button"
          onClick={onEnterFullscreen}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary text-accent-purple hover:border-accent-purple font-semibold cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>{t('viewer_fullscreen')}</span>
        </button>
      </div>
    </div>
  );
}
