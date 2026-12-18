import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { LocalSheetItem } from '../types/music';
import {
  extractChordProMetadata,
  extractFolderTagsFromZipPath,
  updateChordProMetadata,
} from './chordpro-tags';

/**
 * Извлекает заголовок песни из директивы {title: ...} или первой непустой текстовой строки.
 */
export function resolveSongTitleFromContent(content: string, fallback: string): string {
  const titleMatch = content.match(/\{title\s*:\s*([^}]+)\}/i);
  if (titleMatch?.[1]?.trim()) {
    return titleMatch[1].trim();
  }
  const firstLine = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length > 0 && !l.startsWith('{'));
  if (!firstLine || firstLine.includes('[')) {
    return fallback;
  }
  return firstLine.slice(0, 64);
}

/**
 * Очищает имя файла или папки для ZIP-архива, сохраняя пробелы, скобки и кириллицу.
 */
export function sanitizeZipSongFileName(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 0 ? cleaned : 'Untitled Song';
}

/**
 * Упаковывает список песен в ZIP-архив (при mapTagsToFolders = true раскладывает по папкам из {tags: ...}).
 */
export function buildSongsZipArchive(
  sheets: ReadonlyArray<{ title: string; content: string }>,
  options: { mapTagsToFolders?: boolean } = {},
): Uint8Array {
  const mapTagsToFolders = options.mapTagsToFolders ?? true;
  const archiveEntries: Record<string, Uint8Array> = {};
  const usedPaths = new Map<string, number>();

  for (const sheet of sheets) {
    const meta = extractChordProMetadata(sheet.content);
    const folderSegments = mapTagsToFolders
      ? meta.tags.map((tag) => sanitizeZipSongFileName(tag)).filter((seg) => seg.length > 0)
      : [];

    const baseName = sanitizeZipSongFileName(meta.title || sheet.title);
    const folderPrefix = folderSegments.length > 0 ? `${folderSegments.join('/')}/` : '';
    const fullBasePath = `${folderPrefix}${baseName}`;

    const lowerKey = fullBasePath.toLowerCase();
    const seenCount = usedPaths.get(lowerKey) ?? 0;
    usedPaths.set(lowerKey, seenCount + 1);

    const finalPath =
      seenCount === 0 ? `${fullBasePath}.cho` : `${fullBasePath} (${seenCount + 1}).cho`;
    archiveEntries[finalPath] = strToU8(sheet.content);
  }

  return zipSync(archiveEntries, { level: 6 });
}

/**
 * Распаковывает ZIP-архив с песнями, игнорируя общую корневую папку-обёртку архива и преобразуя вложенные папки в теги.
 */
export function parseSongsFromZipArchive(
  zipBytes: Uint8Array,
  options: { convertFoldersToTags: boolean; nowTimestamp?: number; archiveFileName?: string },
): LocalSheetItem[] {
  const unpacked = unzipSync(zipBytes);
  const now = options.nowTimestamp ?? Date.now();

  const validEntries: Array<{ normalizedPath: string; contentBytes: Uint8Array }> = [];
  for (const [entryPath, contentBytes] of Object.entries(unpacked)) {
    const normalizedPath = entryPath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (
      normalizedPath.endsWith('/') ||
      normalizedPath.includes('__MACOSX/') ||
      normalizedPath.startsWith('__MACOSX')
    ) {
      continue;
    }

    const baseFileName = normalizedPath.split('/').pop() ?? normalizedPath;
    if (!baseFileName || baseFileName.startsWith('.')) {
      continue;
    }

    if (!/\.(cho|txt|crd|chopro|chordpro)$/i.test(baseFileName)) {
      continue;
    }

    validEntries.push({ normalizedPath, contentBytes });
  }

  // Определяем, лежат ли все файлы внутри единой корневой папки-обёртки архива (например, ukechords-songs/...)
  const archiveBaseName = options.archiveFileName
    ? options.archiveFileName
        .replace(/\.zip$/i, '')
        .trim()
        .toLowerCase()
    : '';

  const topSegments = validEntries.map((e) => {
    const parts = e.normalizedPath.split('/').filter(Boolean);
    return parts.length > 1 ? (parts.at(0) ?? '') : '';
  });

  const firstTop = topSegments.at(0) ?? '';
  const matchesArchiveFileName =
    archiveBaseName.length > 0 && firstTop.toLowerCase() === archiveBaseName;
  const allShareSingleRootWrapper =
    validEntries.length > 0 &&
    firstTop.length > 0 &&
    topSegments.every((seg) => seg === firstTop) &&
    (matchesArchiveFileName ||
      (validEntries.length > 1 &&
        validEntries.some((e) => e.normalizedPath.split('/').filter(Boolean).length >= 3)));

  const imported: LocalSheetItem[] = [];

  for (const entry of validEntries) {
    let text = strFromU8(entry.contentBytes).replace(/^\uFEFF/, '');
    if (!text.trim()) {
      continue;
    }

    const effectivePath = allShareSingleRootWrapper
      ? entry.normalizedPath.split('/').slice(1).join('/')
      : entry.normalizedPath;

    const baseFileName = effectivePath.split('/').pop() ?? effectivePath;
    const fallbackName = baseFileName.replace(/\.(cho|txt|crd|chopro|chordpro)$/i, '').trim();
    const title = resolveSongTitleFromContent(text, fallbackName || 'Untitled Song');

    if (options.convertFoldersToTags) {
      const folderTags = extractFolderTagsFromZipPath(effectivePath);
      if (folderTags.length > 0) {
        const existingMeta = extractChordProMetadata(text);
        // Теги папок идут первыми (в самый верх), пользовательские теги из песни — ниже без дубликатов
        text = updateChordProMetadata(text, {
          title: existingMeta.title || title,
          key: existingMeta.key,
          tags: Array.of(...folderTags, ...existingMeta.tags),
        });
      }
    }

    imported.push({
      id: crypto.randomUUID(),
      title,
      content: text,
      updatedAt: now,
      lastOpenedAt: now,
      isStarred: false,
    });
  }

  return imported;
}
