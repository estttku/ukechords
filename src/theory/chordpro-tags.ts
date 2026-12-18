export interface ChordProMetadata {
  title: string;
  key: string;
  tags: string[];
}

/**
 * Извлекает метаданные {title}, {key} и {tag} из текста песни ChordPro.
 */
export function extractChordProMetadata(rawText: string): ChordProMetadata {
  let title = '';
  let key = '';
  const tags: string[] = [];
  const seenLower = new Set<string>();

  for (const line of rawText.split(/\r?\n/)) {
    const trimmed = line.trim();
    const match = trimmed.match(/^\{([a-zA-Z0-9_-]+)\s*:\s*([^}]+)\}$/);
    if (!match) continue;

    const directive = (match[1] ?? '').toLowerCase();
    const rawVal = (match[2] ?? '').trim();
    if (!rawVal) continue;

    if (directive === 'title' && !title) {
      title = rawVal;
    } else if (directive === 'key' && !key) {
      key = rawVal;
    } else if (directive === 'tag' || directive === 'tags') {
      for (const part of rawVal.split(',')) {
        const cleanTag = part.trim();
        const lower = cleanTag.toLowerCase();
        if (cleanTag && !seenLower.has(lower)) {
          seenLower.add(lower);
          tags.push(cleanTag);
        }
      }
    }
  }

  return { title, key, tags };
}

/**
 * Обновляет директивы {title}, {key} и {tag} в документе ChordPro, сохраняя порядок ({title} -> {key} -> {tag}).
 */
export function updateChordProMetadata(rawText: string, nextMeta: ChordProMetadata): string {
  const lines = rawText.split(/\r?\n/);
  const bodyLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(/^\{([a-zA-Z0-9_-]+)\s*:\s*([^}]*)\}$/);
    if (match) {
      const directive = (match[1] ?? '').toLowerCase();
      if (
        directive === 'title' ||
        directive === 'key' ||
        directive === 'tag' ||
        directive === 'tags'
      ) {
        continue;
      }
    }
    bodyLines.push(line);
  }

  while (bodyLines.length > 0 && (bodyLines.at(0)?.trim() ?? '') === '') {
    bodyLines.shift();
  }

  const headerLines: string[] = [];
  const cleanTitle = nextMeta.title.trim();
  const cleanKey = nextMeta.key.trim();

  if (cleanTitle) {
    headerLines.push(`{title: ${cleanTitle}}`);
  }
  if (cleanKey) {
    headerLines.push(`{key: ${cleanKey}}`);
  }

  const seenLower = new Set<string>();
  const uniqueTags: string[] = [];
  for (const rawTag of nextMeta.tags) {
    const cleanTag = rawTag.trim();
    const lower = cleanTag.toLowerCase();
    if (cleanTag && !seenLower.has(lower)) {
      seenLower.add(lower);
      uniqueTags.push(cleanTag);
    }
  }
  if (uniqueTags.length > 0) {
    headerLines.push(`{tags: ${uniqueTags.join(', ')}}`);
  }

  if (headerLines.length === 0) {
    return bodyLines.join('\n');
  }
  if (bodyLines.length === 0) {
    return headerLines.join('\n');
  }
  return `${headerLines.join('\n')}\n${bodyLines.join('\n')}`;
}

/**
 * Удаляет указанный тег (без учёта регистра) из текста песни ChordPro.
 */
export function removeTagFromChordPro(rawText: string, tagToRemove: string): string {
  const targetLower = tagToRemove.trim().toLowerCase();
  if (!targetLower) return rawText;

  const meta = extractChordProMetadata(rawText);
  const filteredTags = meta.tags.filter((t) => t.toLowerCase() !== targetLower);
  if (filteredTags.length === meta.tags.length) {
    return rawText;
  }
  return updateChordProMetadata(rawText, {
    title: meta.title,
    key: meta.key,
    tags: filteredTags,
  });
}

/**
 * Извлекает названия папок из относительного пути файла внутри ZIP-архива (игнорируя служебные каталоги).
 */
export function extractFolderTagsFromZipPath(zipEntryPath: string): string[] {
  const normalized = zipEntryPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = normalized.split('/').filter((p) => p.trim().length > 0);
  if (parts.length <= 1) {
    return [];
  }

  const folderSegments = parts.slice(0, -1);
  const tags: string[] = [];
  const seenLower = new Set<string>();

  for (const folder of folderSegments) {
    const clean = folder.trim();
    if (!clean || clean === '.' || clean === '..' || clean === '__MACOSX') {
      continue;
    }
    const lower = clean.toLowerCase();
    if (!seenLower.has(lower)) {
      seenLower.add(lower);
      tags.push(clean);
    }
  }

  return tags;
}

/**
 * Автоматически объединяет разрозненные директивы {tag: ...} в единую {tags: 1, 2}, если в песне есть теги.
 */
export function normalizeChordProTagsSyntax(rawText: string): string {
  const hasSeparateTagDirective = /^\s*\{tag\s*:/im.test(rawText);
  const multipleTagsDirectives = (rawText.match(/^\s*\{tags?\s*:/gim) ?? []).length > 1;
  if (!hasSeparateTagDirective && !multipleTagsDirectives) {
    return rawText;
  }
  const meta = extractChordProMetadata(rawText);
  return updateChordProMetadata(rawText, meta);
}

/**
 * Собирает уникальный отсортированный список всех тегов по коллекции песен.
 */
export function collectAllTagsFromSheets(
  sheets: ReadonlyArray<{ content: string }>,
): Array<{ tag: string; count: number }> {
  const map = new Map<string, { tag: string; count: number }>();

  for (const sheet of sheets) {
    const { tags } = extractChordProMetadata(sheet.content);
    for (const tag of tags) {
      const lower = tag.toLowerCase();
      const existing = map.get(lower);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(lower, { tag, count: 1 });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.tag.localeCompare(b.tag));
}
