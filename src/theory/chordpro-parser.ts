import { Note } from '@tonaljs/tonal';
import { applyCapoToChord } from './chord-substitutions';

export interface ParsedSongLine {
  type: 'meta' | 'lyric' | 'empty';
  metaKey?: string;
  metaValue?: string;
  segments: Array<{ chord: string | null; text: string }>;
}

/**
 * Транспонирует отдельный символ аккорда на заданное число полутонов.
 */
export function transposeSingleChord(symbol: string, semitones: number): string {
  const match = symbol.match(/^([A-G][#b]?)(.*)$/);
  if (!match) {
    return symbol;
  }
  const root = match[1] ?? '';
  const suffix = match[2] ?? '';
  const midi = Note.midi(`${root}4`);
  if (midi === null) {
    return symbol;
  }
  const transposedFull = Note.fromMidi(midi + semitones);
  const newRoot = Note.pitchClass(transposedFull);
  return `${newRoot}${suffix}`;
}

/**
 * Конвертирует текст формата «аккорды строкой выше слов» в стандартный формат ChordPro [Аккорд]Слово.
 */
export function convertOverTextToChordPro(rawText: string): string {
  if (rawText.includes('[') && rawText.includes(']')) {
    return rawText;
  }

  const lines = rawText.split(/\r?\n/);
  const output: string[] = [];
  const chordLineRegex =
    /^(\s*[A-G][#b]?(?:m|maj|min|dim|aug|sus|add|7|9|11|13|6|5|\/[A-G][#b]?)*\s*)+$/;

  for (let i = 0; i < lines.length; i += 1) {
    const current = lines.at(i) ?? '';
    const next = lines.at(i + 1);

    if (
      current.trim().length > 0 &&
      chordLineRegex.test(current) &&
      next !== undefined &&
      !chordLineRegex.test(next)
    ) {
      let merged = next;
      const matches = Array.from(current.matchAll(/\S+/g));
      // Вставляем аккорды с конца строки к началу, чтобы не сбивать индексы
      for (let m = matches.length - 1; m >= 0; m -= 1) {
        const item = matches.at(m);
        if (!item || item.index === undefined) continue;
        const pos = Math.min(item.index, merged.length);
        merged = `${merged.slice(0, pos)}[${item[0]}]${merged.slice(pos)}`;
      }
      output.push(merged);
      i += 1;
    } else {
      output.push(current);
    }
  }

  return output.join('\n');
}

/**
 * Разбирает текст ChordPro на структурированные строки с метаданными и сегментами аккорд+текст.
 */
export function parseChordProContent(rawInput: string, transposeSteps = 0): ParsedSongLine[] {
  const normalized = convertOverTextToChordPro(rawInput);
  const lines = normalized
    .split(/\r?\n/)
    .filter((line) => !/^\{\s*(?:tag|tags)\s*:\s*[^}]*\}$/i.test(line.trim()));

  return lines.map((line) => {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      return { type: 'empty', segments: [] };
    }

    const metaMatch = trimmed.match(/^\{([a-zA-Z0-9_-]+)\s*:\s*(.+)\}$/);
    if (metaMatch) {
      const metaKey = (metaMatch[1] ?? '').toLowerCase();
      return {
        type: 'meta',
        metaKey,
        metaValue: metaMatch[2] ?? '',
        segments: [],
      };
    }

    const parts = line.split(/(\[[^\]]+\])/g).filter((p) => p.length > 0);
    const segments: Array<{ chord: string | null; text: string }> = [];
    let pendingChord: string | null = null;

    for (const part of parts) {
      if (part.startsWith('[') && part.endsWith(']')) {
        if (pendingChord !== null) {
          segments.push({ chord: pendingChord, text: ' ' });
        }
        const rawChord = part.slice(1, -1).trim();
        pendingChord =
          transposeSteps !== 0 ? transposeSingleChord(rawChord, transposeSteps) : rawChord;
      } else {
        segments.push({ chord: pendingChord, text: part });
        pendingChord = null;
      }
    }

    if (pendingChord !== null) {
      segments.push({ chord: pendingChord, text: '' });
    }

    return { type: 'lyric', segments };
  });
}

/**
 * Преобразует текст формата «аккорды над строками» в полноценный документ ChordPro (.cho) с тегом {title: ...}.
 */
export function formatTextToChordProDocument(
  rawText: string,
  fallbackTitle = 'Untitled Song',
): string {
  const chordLineRegex =
    /^(\s*[A-G][#b]?(?:m|maj|min|dim|aug|sus|add|7|9|11|13|6|5|\/[A-G][#b]?)*\s*)+$/;
  const lines = rawText.split(/\r?\n/);
  const firstNonEmptyIdx = lines.findIndex((l) => l.trim().length > 0);

  let detectedTitle =
    fallbackTitle.replace(/\.(txt|cho|crd|chopro)$/i, '').trim() || 'Untitled Song';
  let bodyLines = lines;

  if (firstNonEmptyIdx >= 0) {
    const firstLine = lines.at(firstNonEmptyIdx)?.trim() ?? '';
    const hasMetaTitle = /^\{title\s*:/i.test(firstLine);
    const isChordLine = chordLineRegex.test(firstLine);

    if (!hasMetaTitle && !isChordLine) {
      detectedTitle = firstLine;
      bodyLines = lines.slice(firstNonEmptyIdx + 1);
    }
  }

  const convertedBody = convertOverTextToChordPro(bodyLines.join('\n')).trim();
  if (/^\{title\s*:/i.test(convertedBody)) {
    return convertedBody;
  }
  return `{title: ${detectedTitle}}\n\n${convertedBody}`;
}

/**
 * Постоянно применяет заданное транспонирование и каподастр ко всем аккордам и директиве {key: ...} в тексте ChordPro.
 */
export function applyTransposeAndCapoToSongText(
  rawInput: string,
  transposeSteps: number,
  capoFret: number,
): string {
  if (transposeSteps === 0 && capoFret === 0) {
    return rawInput;
  }

  const normalized = convertOverTextToChordPro(rawInput);

  return normalized
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      const keyMatch = trimmed.match(/^\{key\s*:\s*([^}]+)\}$/i);
      if (keyMatch) {
        const rawKey = (keyMatch[1] ?? '').trim();
        if (!rawKey) return line;
        const shifted =
          transposeSteps !== 0 ? transposeSingleChord(rawKey, transposeSteps) : rawKey;
        const finalKey = capoFret !== 0 ? applyCapoToChord(shifted, capoFret) : shifted;
        return `{key: ${finalKey}}`;
      }

      if (/^\{[a-zA-Z0-9_-]+\s*:/.test(trimmed)) {
        return line;
      }

      return line.replace(/\[([^\]]+)\]/g, (_full, inner: string) => {
        const cleanChord = inner.trim();
        if (!cleanChord) return '[]';
        const shifted =
          transposeSteps !== 0 ? transposeSingleChord(cleanChord, transposeSteps) : cleanChord;
        const finalChord = capoFret !== 0 ? applyCapoToChord(shifted, capoFret) : shifted;
        return `[${finalChord}]`;
      });
    })
    .join('\n');
}
