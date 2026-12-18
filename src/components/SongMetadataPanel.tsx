import { HelpCircle, Plus, Tag, X } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useMemo, useState } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { extractChordProMetadata, updateChordProMetadata } from '../theory/chordpro-tags';

interface SongMetadataPanelProps {
  rawText: string;
  existingTags: readonly string[];
  onChangeText: (nextText: string) => void;
}

/**
 * Отображает панель редактирования метаданных песни ({title}, {key}, {tag}) по нажатию на шестерёнку.
 */
export function SongMetadataPanel({
  rawText,
  existingTags,
  onChangeText,
}: SongMetadataPanelProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);
  const [newTagInput, setNewTagInput] = useState('');
  const [showTagsHelp, setShowTagsHelp] = useState(false);

  const meta = useMemo(() => extractChordProMetadata(rawText), [rawText]);

  const tagsHelpTooltip =
    locale === 'ru'
      ? 'Указывайте теги через запятую. При экспорте в ZIP теги превращаются во вложенные папки в том же порядке, поэтому лучше всего использовать структуру «стиль, имя исполнителя».'
      : 'Enter tags separated by commas. When exporting to ZIP, tags become nested folders in the exact same order, so using a "genre, artist name" structure works best.';

  const handleTitleChange = (nextTitle: string): void => {
    onChangeText(
      updateChordProMetadata(rawText, {
        title: nextTitle,
        key: meta.key,
        tags: meta.tags,
      }),
    );
  };

  const handleKeyChange = (nextKey: string): void => {
    onChangeText(
      updateChordProMetadata(rawText, {
        title: meta.title,
        key: nextKey,
        tags: meta.tags,
      }),
    );
  };

  const handleAddTag = (rawInput: string): void => {
    const parts = rawInput
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    if (parts.length === 0) return;

    const merged = Array.from(meta.tags);
    for (const part of parts) {
      if (!merged.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
        merged.push(part);
      }
    }

    onChangeText(
      updateChordProMetadata(rawText, {
        title: meta.title,
        key: meta.key,
        tags: merged,
      }),
    );
    setNewTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string): void => {
    onChangeText(
      updateChordProMetadata(rawText, {
        title: meta.title,
        key: meta.key,
        tags: meta.tags.filter((item) => item.toLowerCase() !== tagToRemove.toLowerCase()),
      }),
    );
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag(newTagInput);
    }
  };

  const quickSuggestions = useMemo(
    () =>
      existingTags
        .filter((tag) => !meta.tags.some((m) => m.toLowerCase() === tag.toLowerCase()))
        .slice(0, 8),
    [existingTags, meta.tags],
  );

  return (
    <div className="p-2.5 rounded border border-accent-purple/40 bg-bg-primary space-y-2.5 font-code text-xs">
      <div className="font-bold text-accent-purple">{t('viewer_song_settings_title')}</div>

      <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-2">
        <label className="space-y-1">
          <span className="text-[11px] text-fg-muted block">{t('viewer_song_meta_title')}:</span>
          <input
            type="text"
            value={meta.title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Song Title..."
            className="w-full px-2 py-1 rounded border border-border-subtle bg-bg-secondary text-fg-primary outline-none focus:border-accent-cyan"
          />
        </label>

        <label className="space-y-1">
          <span className="text-[11px] text-fg-muted block">{t('viewer_song_meta_key')}:</span>
          <input
            type="text"
            value={meta.key}
            onChange={(e) => handleKeyChange(e.target.value)}
            placeholder="Am / C"
            className="w-full px-2 py-1 rounded border border-border-subtle bg-bg-secondary text-accent-cyan font-bold outline-none focus:border-accent-cyan"
          />
        </label>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-fg-muted">{t('viewer_song_meta_tags')}:</span>
          <button
            type="button"
            onClick={() => setShowTagsHelp(!showTagsHelp)}
            data-tip={tagsHelpTooltip}
            className="text-accent-cyan hover:text-accent-purple cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>

        {showTagsHelp && (
          <p className="p-2 rounded border border-accent-cyan/30 bg-bg-secondary text-[11px] text-fg-secondary leading-relaxed">
            {tagsHelpTooltip}
          </p>
        )}

        {meta.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {meta.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan text-[11px]"
              >
                <Tag className="w-2.5 h-2.5" />
                <span>{tag}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  className="text-fg-muted hover:text-accent-red cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={newTagInput}
            onChange={(e) => setNewTagInput(e.target.value)}
            onKeyDown={handleTagKeyDown}
            placeholder={t('viewer_song_add_tag_placeholder')}
            className="flex-1 px-2 py-1 rounded border border-border-subtle bg-bg-secondary text-fg-primary outline-none focus:border-accent-purple"
          />
          <button
            type="button"
            disabled={!newTagInput.trim()}
            onClick={() => handleAddTag(newTagInput)}
            className="p-1 rounded border border-border-subtle bg-bg-tertiary text-accent-green hover:border-accent-green cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {quickSuggestions.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {quickSuggestions.map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => handleAddTag(sug)}
                className="px-1.5 py-0.5 rounded border border-border-subtle bg-bg-secondary text-[10px] text-fg-muted hover:text-accent-cyan hover:border-accent-cyan cursor-pointer"
              >
                + {sug}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
