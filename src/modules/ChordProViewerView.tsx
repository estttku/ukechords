import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Download,
  FilePlus,
  FolderUp,
  HelpCircle,
  Loader2,
  Minus,
  Pause,
  Play,
  Plus,
  Printer,
  Repeat,
  Square,
  Star,
  Trash2,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import { type ChangeEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { FINGERPICKING_PATTERNS } from '../audio/fingerpicking-patterns';
import { jamRhythmEngine } from '../audio/rhythm-scheduler';
import { REAL_STRUM_PATTERNS } from '../audio/strum-patterns';
import { screenWakeLock } from '../audio/wake-lock';
import { ChordDiagramSvg } from '../components/ChordDiagramSvg';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { generateChordVoicings } from '../theory/chord-generator';
import { applyCapoToChord } from '../theory/chord-substitutions';
import { formatTextToChordProDocument, parseChordProContent } from '../theory/chordpro-parser';
import type { LocalSheetItem } from '../types/music';
import { getStandardTunings } from '../utils/preset-toml';

const OPEN_DEMO_SONG = `{title: Midnight Coding on the Shore (Original Demo)}
{key: Am}
[Am]Stars above the [G]harbor light the [C]terminal screen
[Am]Four nylon [G]strings ring clear and [C]clean
[Am]Waves keep the [G]tempo steady [C]through the night
[Am]Every chord [G]progression feels [C]just right`;

/**
 * Извлекает заголовок из директивы {title: ...} или первой непустой строки.
 */
function extractSongTitle(content: string, fallback: string): string {
  const titleMatch = content.match(/\{title\s*:\s*([^}]+)\}/i);
  if (titleMatch?.[1]?.trim()) {
    return titleMatch[1].trim();
  }
  const firstLine = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length > 0 && !l.startsWith('{'));
  return firstLine ? firstLine.slice(0, 48) : fallback;
}

export function ChordProViewerView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const localSheets = useAppStore((s) => s.localSheets);
  const activeSheetId = useAppStore((s) => s.activeSheetId);
  const upsertLocalSheet = useAppStore((s) => s.upsertLocalSheet);
  const importLocalSheetsBatch = useAppStore((s) => s.importLocalSheetsBatch);
  const deleteLocalSheet = useAppStore((s) => s.deleteLocalSheet);
  const toggleStarSheet = useAppStore((s) => s.toggleStarSheet);
  const markSheetOpened = useAppStore((s) => s.markSheetOpened);
  const bpm = useAppStore((s) => s.bpm);
  const setBpm = useAppStore((s) => s.setBpm);
  const customStrums = useAppStore((s) => s.customStrums);
  const customPicks = useAppStore((s) => s.customPicks);
  const saveAnalysisResult = useAppStore((s) => s.saveAnalysisResult);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);

  const activeStrings = useMemo(
    () => (tuningId === 'custom' ? customStrings : getStandardTunings()[tuningId]),
    [tuningId, customStrings],
  );

  const { t } = createTranslator(locale);

  // Фиксируем порядок ID при монтировании компонента, чтобы список не прыгал при клике
  const initialOrderRef = useRef<string[]>(
    [...localSheets]
      .sort((a, b) => {
        if (a.isStarred !== b.isStarred) return a.isStarred ? -1 : 1;
        return (b.lastOpenedAt ?? b.updatedAt) - (a.lastOpenedAt ?? a.updatedAt);
      })
      .map((s) => s.id),
  );

  const initialSheet = useMemo(() => {
    if (activeSheetId) {
      const found = localSheets.find((s) => s.id === activeSheetId);
      if (found) return found;
    }
    const firstId = initialOrderRef.current.at(0);
    return (firstId ? localSheets.find((s) => s.id === firstId) : localSheets.at(0)) ?? null;
  }, []);

  const [currentId, setCurrentId] = useState<string>(() => initialSheet?.id ?? crypto.randomUUID());
  const [rawText, setRawText] = useState<string>(() => initialSheet?.content ?? OPEN_DEMO_SONG);
  const [transpose, setTranspose] = useState(0);
  const [capoFret, setCapoFret] = useState(0);
  const [selectedPopupChord, setSelectedPopupChord] = useState<string | null>(null);
  const [autoScroll, setAutoScroll] = useState(false);
  const [showConvertPanel, setShowConvertPanel] = useState(false);
  const [showSourceHelp, setShowSourceHelp] = useState(false);
  const [isConvertingZip, setIsConvertingZip] = useState(false);

  // Состояние встроенного плеера аккордов текущей песни (восстанавливается из сохранённой песни)
  const [songPlayMode, setSongPlayMode] = useState<'strum' | 'pick'>(
    () => initialSheet?.playMode ?? 'strum',
  );
  const [songPatternId, setSongPatternId] = useState<string>(
    () => initialSheet?.strumPatternId ?? 'island',
  );
  const [songPickPatternId, setSongPickPatternId] = useState<string>(
    () => initialSheet?.pickPatternId ?? 'pick-forward',
  );
  const [songMetronome, setSongMetronome] = useState<boolean>(true);
  const [isSongPlaying, setIsSongPlaying] = useState<boolean>(false);
  const [isSongPaused, setIsSongPaused] = useState<boolean>(false);
  const [activeSongChordIndex, setActiveSongChordIndex] = useState<number>(-1);
  useEffect(() => {
    if (!autoScroll) {
      void screenWakeLock.release();
      return;
    }
    void screenWakeLock.request();
    const timer = window.setInterval(() => {
      window.scrollBy({ top: 1, behavior: 'auto' });
    }, 45);
    return () => {
      window.clearInterval(timer);
      void screenWakeLock.release();
    };
  }, [autoScroll]);

  // Мгновенное автосохранение изменений текста и заголовка в IndexedDB
  const handleTextChange = (nextText: string): void => {
    setRawText(nextText);
    const existing = localSheets.find((s) => s.id === currentId);
    const computedTitle = extractSongTitle(nextText, existing?.title ?? 'Untitled Song');
    const now = Date.now();

    if (!initialOrderRef.current.includes(currentId)) {
      initialOrderRef.current = Array.of(currentId, ...initialOrderRef.current);
    }

    upsertLocalSheet({
      id: currentId,
      title: computedTitle,
      content: nextText,
      updatedAt: now,
      lastOpenedAt: existing?.lastOpenedAt ?? now,
      isStarred: existing?.isStarred ?? false,
      playMode: songPlayMode,
      strumPatternId: songPatternId,
      pickPatternId: songPickPatternId,
    });
  };

  /**
   * Сохраняет выбранный режим (бой/перебор) и идентификатор рисунка в карточку текущей песни в IndexedDB.
   */
  const persistSongRhythmChoice = (
    nextMode: 'strum' | 'pick',
    nextStrumId: string,
    nextPickId: string,
  ): void => {
    const existing = localSheets.find((s) => s.id === currentId);
    const computedTitle = extractSongTitle(rawText, existing?.title ?? 'Untitled Song');
    const now = Date.now();
    upsertLocalSheet({
      id: currentId,
      title: computedTitle,
      content: rawText,
      updatedAt: existing?.updatedAt ?? now,
      lastOpenedAt: existing?.lastOpenedAt ?? now,
      isStarred: existing?.isStarred ?? false,
      playMode: nextMode,
      strumPatternId: nextStrumId,
      pickPatternId: nextPickId,
    });
  };

  // Отображаем песни в порядке, зафиксированном при входе в раздел (без скачков при клике)
  const orderedMySongs = useMemo(() => {
    const orderMap = new Map<string, number>();
    for (const [idx, id] of initialOrderRef.current.entries()) {
      orderMap.set(id, idx);
    }

    return [...localSheets].sort((a, b) => {
      const idxA = orderMap.get(a.id) ?? 9999;
      const idxB = orderMap.get(b.id) ?? 9999;
      return idxA - idxB;
    });
  }, [localSheets]);

  const parsedLines = useMemo(() => parseChordProContent(rawText, transpose), [rawText, transpose]);

  // Линейный список всех аккордов песни с привязкой к координатам в тексте для подсветки при проигрывании
  const songChordSequence = useMemo(() => {
    const seq: Array<{ barIdx: number; lineIdx: number; segIdx: number; symbol: string }> = [];
    parsedLines.forEach((line, lineIdx) => {
      if (line.type !== 'lyric') return;
      line.segments.forEach((seg, segIdx) => {
        if (!seg.chord) return;
        seq.push({
          barIdx: seq.length,
          lineIdx,
          segIdx,
          symbol: applyCapoToChord(seg.chord, capoFret),
        });
      });
    });
    return seq;
  }, [parsedLines, capoFret]);

  const resolvedSongCustomStrum = useMemo(() => {
    const found = customStrums.find((s) => s.id === songPatternId);
    return found ? found.steps : undefined;
  }, [songPatternId, customStrums]);

  const resolvedSongCustomPick = useMemo(() => {
    const found = customPicks.find((p) => p.id === songPickPatternId);
    return found ? found.stringSequence : undefined;
  }, [songPickPatternId, customPicks]);

  useEffect(() => {
    return () => {
      jamRhythmEngine.stop();
    };
  }, []);

  useEffect(() => {
    if (!isSongPlaying) return;
    jamRhythmEngine.queuePatternUpdate({
      playMode: songPlayMode,
      patternId: songPlayMode === 'strum' ? songPatternId : songPickPatternId,
      customSteps: resolvedSongCustomStrum,
      customPickSeq: resolvedSongCustomPick,
    });
  }, [
    isSongPlaying,
    songPlayMode,
    songPatternId,
    songPickPatternId,
    resolvedSongCustomStrum,
    resolvedSongCustomPick,
  ]);

  const handleToggleSongPlay = async (): Promise<void> => {
    if (isSongPlaying) {
      jamRhythmEngine.stop();
      setIsSongPlaying(false);
      setIsSongPaused(false);
      setActiveSongChordIndex(-1);
      return;
    }

    if (songChordSequence.length === 0) return;

    const bars = songChordSequence.map((item) => ({
      id: `song-bar-${item.barIdx}`,
      symbol: item.symbol,
      roman: '•',
      voicing: generateChordVoicings(item.symbol, activeStrings, 8).at(0) ?? null,
    }));

    setIsSongPlaying(true);
    setIsSongPaused(false);
    setActiveSongChordIndex(0);

    await jamRhythmEngine.start({
      bars,
      bpm,
      playMode: songPlayMode,
      patternId: songPlayMode === 'strum' ? songPatternId : songPickPatternId,
      customSteps: resolvedSongCustomStrum,
      customPickSeq: resolvedSongCustomPick,
      tuningStrings: activeStrings,
      metronomeEnabled: songMetronome,
      onTick: (state) => {
        setActiveSongChordIndex(state.barIndex);
      },
    });
  };

  const handleToggleSongPause = (): void => {
    if (!isSongPlaying) return;
    if (isSongPaused) {
      jamRhythmEngine.resume();
      setIsSongPaused(false);
    } else {
      jamRhythmEngine.pause();
      setIsSongPaused(true);
    }
  };

  const handleToggleSongMetronome = (): void => {
    const next = !songMetronome;
    setSongMetronome(next);
    jamRhythmEngine.setMetronomeEnabled(next);
  };

  const popupVoicing = useMemo(() => {
    if (!selectedPopupChord) return null;
    const shapeChord = applyCapoToChord(selectedPopupChord, capoFret);
    return generateChordVoicings(shapeChord, activeStrings, 10).at(0) ?? null;
  }, [selectedPopupChord, capoFret, activeStrings]);

  const handleFileImport = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.item(0);
    if (!file) return;
    const text = await file.text();
    const now = Date.now();
    const newId = crypto.randomUUID();
    const title = extractSongTitle(text, file.name);
    setCurrentId(newId);
    setRawText(text);
    setTranspose(0);
    initialOrderRef.current = Array.of(newId, ...initialOrderRef.current);
    upsertLocalSheet({
      id: newId,
      title,
      content: text,
      updatedAt: now,
      lastOpenedAt: now,
      isStarred: false,
    });
  };

  const handleCreateNewSheet = (): void => {
    const num = localSheets.length + 1;
    const template = `{title: Song #${num}}\n{key: C}\n[C]First line of [G]lyrics here\n[Am]Second line [F]continues`;
    const now = Date.now();
    const newId = crypto.randomUUID();
    setCurrentId(newId);
    setRawText(template);
    setTranspose(0);
    initialOrderRef.current = Array.of(newId, ...initialOrderRef.current);
    upsertLocalSheet({
      id: newId,
      title: `Song #${num}`,
      content: template,
      updatedAt: now,
      lastOpenedAt: now,
      isStarred: false,
    });
  };

  const handleExportCho = (): void => {
    const blob = new Blob(Array.of(rawText), { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ukechords-song.cho';
    link.click();
    URL.revokeObjectURL(url);
  };

  /**
   * Упаковывает все сохранённые песни в один ZIP-архив с помощью fflate.
   */
  const handleExportAllZip = (): void => {
    if (localSheets.length === 0) return;
    const archiveEntries: Record<string, Uint8Array> = {};
    localSheets.forEach((sheet, idx) => {
      const safeName = `${idx + 1}_${sheet.title.replace(/[^a-zA-Z0-9а-яА-ЯёЁ_-]/g, '_')}.cho`;
      archiveEntries[safeName] = strToU8(sheet.content);
    });
    const zipped = zipSync(archiveEntries, { level: 6 });
    const blob = new Blob(Array.of(zipped), { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ukechords-songs.zip';
    link.click();
    URL.revokeObjectURL(url);
  };

  /**
   * Распаковывает ZIP-архив с песнями и добавляет их в "Мои песни".
   */
  const handleImportAllZip = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.item(0);
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const unpacked = unzipSync(bytes);
    const now = Date.now();
    const imported: LocalSheetItem[] = [];

    for (const [filename, contentBytes] of Object.entries(unpacked)) {
      if (filename.endsWith('/')) continue;
      const text = strFromU8(contentBytes);
      const id = crypto.randomUUID();
      const title = extractSongTitle(text, filename.replace(/\.(cho|txt|crd)$/i, ''));
      initialOrderRef.current.push(id);
      imported.push({
        id,
        title,
        content: text,
        updatedAt: now,
        lastOpenedAt: now,
        isStarred: false,
      });
    }

    if (imported.length > 0) {
      importLocalSheetsBatch(imported);
    }
  };

  /**
   * Извлекает все аккорды из текущей песни (с учётом транспонирования и каподастра) и открывает их в Джем-лупере.
   */
  const handleSendSongToLooper = (): void => {
    const songChords: string[] = [];
    for (const line of parsedLines) {
      if (line.type !== 'lyric') continue;
      for (const seg of line.segments) {
        if (!seg.chord) continue;
        const effectiveChord = applyCapoToChord(seg.chord, capoFret);
        if (songChords.at(-1) !== effectiveChord) {
          songChords.push(effectiveChord);
        }
      }
    }
    const limited = songChords.slice(0, 16);
    if (limited.length === 0) return;

    saveAnalysisResult({
      detectedKey: '',
      keyConfidence: 100,
      timestamp: Date.now(),
      chords: limited.map((sym) => ({
        originalInput: sym,
        normalizedSymbol: sym,
        wasRespelled: false,
        respellReasonKey: null,
        romanNumeral: '•',
        harmonicFunction: 'T',
        notes: [],
        soloScales: [],
        commonNotesWithNext: [],
        selectedVoicing: generateChordVoicings(sym, activeStrings, 8).at(0) ?? null,
        allVoicings: [],
      })),
    });
    setActiveTab('jam');
  };

  /**
   * Конвертирует текущий текст песни в формат ChordPro (.cho) и сохраняет.
   */
  const handleConvertCurrentToCho = (): void => {
    const existing = localSheets.find((s) => s.id === currentId);
    const converted = formatTextToChordProDocument(rawText, existing?.title ?? 'Untitled Song');
    handleTextChange(converted);
  };

  /**
   * Принимает ZIP-архив с текстовыми песнями, показывает лоадер на 5 секунд, конвертирует каждую в .cho и скачивает готовый ZIP-архив.
   */
  const handleBatchConvertZip = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.item(0);
    if (!file) return;
    e.target.value = '';

    setIsConvertingZip(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const unpacked = unzipSync(bytes);
      const convertedEntries: Record<string, Uint8Array> = {};

      for (const [filename, contentBytes] of Object.entries(unpacked)) {
        if (filename.endsWith('/')) continue;
        const rawContent = strFromU8(contentBytes);
        const baseFilename = filename.split('/').pop() ?? filename;
        const choContent = formatTextToChordProDocument(rawContent, baseFilename);
        const targetName = `${baseFilename.replace(/\.[^.]+$/, '')}.cho`;
        convertedEntries[targetName] = strToU8(choContent);
      }

      if (Object.keys(convertedEntries).length === 0) return;

      // Показываем индикатор процесса минимум 5 секунд, чтобы пользователь видел завершение конвертации
      await new Promise((resolve) => window.setTimeout(resolve, 1000));

      const zipped = zipSync(convertedEntries, { level: 6 });
      const blob = new Blob(Array.of(zipped), { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'converted-cho-songs.zip';
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsConvertingZip(false);
    }
  };

  return (
    <div className="space-y-5">
      {isConvertingZip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="px-6 py-5 rounded border border-accent-cyan bg-bg-secondary shadow-2xl flex items-center gap-3 font-code text-xs text-fg-primary">
            <Loader2 className="w-5 h-5 text-accent-cyan animate-spin shrink-0" />
            <span className="font-bold text-accent-cyan">{t('viewer_converting_zip')}</span>
          </div>
        </div>
      )}

      <section className="no-print p-3.5 rounded border border-border-subtle bg-bg-secondary space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCreateNewSheet}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-green cursor-pointer"
            >
              <FilePlus className="w-3.5 h-3.5" />
              <span>{t('viewer_new_song')}</span>
            </button>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-cyan cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{t('viewer_import_file')}</span>
              <input
                type="file"
                accept=".cho,.crd,.chopro,.txt,text/plain"
                onChange={(e) => void handleFileImport(e)}
                className="hidden"
              />
            </label>

            <div className="inline-flex items-center gap-1.5 bg-bg-primary border border-border-subtle rounded px-2.5 py-1.5 font-code text-xs">
              <span className="text-fg-muted">{t('viewer_capo')}:</span>
              <select
                value={capoFret}
                onChange={(e) => setCapoFret(Number(e.target.value))}
                className="bg-bg-primary text-accent-orange font-bold outline-none cursor-pointer"
              >
                {Array.from({ length: 8 }, (_, idx) => (
                  <option
                    key={`capo-${idx}`}
                    value={idx}
                    className="bg-bg-secondary text-fg-primary"
                  >
                    {idx === 0 ? '0' : `${t('viewer_fret_word')} ${idx}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex items-center rounded border border-border-subtle bg-bg-primary font-code text-xs">
              <button
                type="button"
                onClick={() => setTranspose((v) => v - 1)}
                className="px-2.5 py-1.5 text-fg-secondary hover:text-accent-orange cursor-pointer"
                title={t('viewer_transpose_down')}
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <span className="w-9 text-center text-accent-cyan font-bold select-none">
                {transpose > 0 ? `+${transpose}` : transpose}
              </span>
              <button
                type="button"
                onClick={() => setTranspose((v) => v + 1)}
                className="px-2.5 py-1.5 text-fg-secondary hover:text-accent-orange cursor-pointer"
                title={t('viewer_transpose_up')}
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setAutoScroll(!autoScroll)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border font-code text-xs cursor-pointer ${
                autoScroll
                  ? 'border-accent-green bg-accent-green/15 text-accent-green'
                  : 'border-border-subtle bg-bg-tertiary text-fg-primary'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>{t('viewer_autoscroll')}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCho}
              title="Скачать .cho"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-purple cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.cho</span>
            </button>

            <button
              type="button"
              onClick={handleSendSongToLooper}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-accent-orange text-bg-primary font-code text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>{t('viewer_send_to_jam')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowConvertPanel(!showConvertPanel)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-accent-cyan hover:border-accent-cyan cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{t('viewer_convert_btn')}</span>
            </button>
          </div>
        </div>

        {/* Вторая линия кнопок: встроенный плеер аккордов текущей песни */}
        <div className="pt-2.5 border-t border-border-subtle/70 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleToggleSongPlay()}
              disabled={songChordSequence.length === 0}
              className={`w-24 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded font-code text-xs font-bold cursor-pointer disabled:opacity-40 ${
                isSongPlaying
                  ? 'bg-accent-red text-bg-primary'
                  : 'bg-accent-green text-bg-primary hover:opacity-90'
              }`}
            >
              {isSongPlaying ? (
                <Square className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{isSongPlaying ? t('jam_stop') : t('jam_play')}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleSongPause}
              disabled={!isSongPlaying}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded border font-code text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isSongPaused
                  ? 'border-accent-yellow bg-accent-yellow/15 text-accent-yellow'
                  : 'border-border-subtle bg-bg-tertiary text-fg-primary hover:border-accent-cyan'
              }`}
            >
              {isSongPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{isSongPaused ? t('jam_resume') : t('jam_pause')}</span>
            </button>

            <div className="inline-flex items-center gap-1.5 bg-bg-primary border border-border-subtle rounded px-2.5 py-1.5 font-code text-xs">
              <span className="text-fg-muted">{t('jam_bpm')}:</span>
              <button
                type="button"
                onClick={() => setBpm(bpm - 5)}
                title="-5 BPM"
                className="p-0.5 text-fg-secondary hover:text-accent-cyan cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="number"
                min={40}
                max={240}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-10 text-center bg-transparent text-accent-cyan font-bold outline-none"
              />
              <button
                type="button"
                onClick={() => setBpm(bpm + 5)}
                title="+5 BPM"
                className="p-0.5 text-fg-secondary hover:text-accent-cyan cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleSongMetronome}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border font-code text-xs cursor-pointer ${
                songMetronome
                  ? 'border-accent-orange bg-accent-orange/15 text-accent-orange font-semibold'
                  : 'border-border-subtle bg-bg-primary text-fg-muted hover:text-fg-primary'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t('jam_metronome')}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5 font-code text-xs">
              <button
                type="button"
                onClick={() => {
                  setSongPlayMode('strum');
                  persistSongRhythmChoice('strum', songPatternId, songPickPatternId);
                }}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  songPlayMode === 'strum'
                    ? 'bg-accent-purple text-bg-primary font-bold'
                    : 'text-fg-muted'
                }`}
              >
                {t('jam_mode_strum')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSongPlayMode('pick');
                  persistSongRhythmChoice('pick', songPatternId, songPickPatternId);
                }}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  songPlayMode === 'pick'
                    ? 'bg-accent-purple text-bg-primary font-bold'
                    : 'text-fg-muted'
                }`}
              >
                {t('jam_mode_pick')}
              </button>
            </div>

            <div className="flex items-center gap-1.5 bg-bg-primary border border-border-subtle rounded px-2.5 py-1.5 font-code text-xs">
              <span className="text-fg-muted">
                {songPlayMode === 'strum' ? t('jam_pattern') : t('jam_mode_pick')}:
              </span>
              {songPlayMode === 'strum' ? (
                <select
                  value={songPatternId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSongPatternId(nextId);
                    persistSongRhythmChoice('strum', nextId, songPickPatternId);
                  }}
                  className="bg-bg-primary text-accent-purple font-bold outline-none cursor-pointer max-w-[240px]"
                >
                  {customStrums.map((pat) => (
                    <option
                      key={pat.id}
                      value={pat.id}
                      className="bg-bg-secondary text-accent-green"
                    >
                      ★ {pat.name}
                    </option>
                  ))}
                  {REAL_STRUM_PATTERNS.filter((p) => p.id !== 'custom').map((pat) => (
                    <option key={pat.id} value={pat.id} className="bg-bg-secondary text-fg-primary">
                      {pat.name}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={songPickPatternId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSongPickPatternId(nextId);
                    persistSongRhythmChoice('pick', songPatternId, nextId);
                  }}
                  className="bg-bg-primary text-accent-cyan font-bold outline-none cursor-pointer max-w-[240px]"
                >
                  {customPicks.map((pat) => (
                    <option
                      key={pat.id}
                      value={pat.id}
                      className="bg-bg-secondary text-accent-green"
                    >
                      ★ {pat.name}
                    </option>
                  ))}
                  {FINGERPICKING_PATTERNS.map((pat) => (
                    <option key={pat.id} value={pat.id} className="bg-bg-secondary text-fg-primary">
                      {pat.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>

        {showConvertPanel && (
          <div className="pt-3 border-t border-border-subtle flex flex-wrap items-center justify-between gap-3 font-code text-xs">
            <span className="text-fg-secondary">{t('viewer_convert_hint')}</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleConvertCurrentToCho}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-accent-purple text-bg-primary font-bold hover:opacity-90 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{t('viewer_convert_current')}</span>
              </button>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan font-bold hover:bg-accent-cyan/20 cursor-pointer">
                <Archive className="w-3.5 h-3.5" />
                <span>{t('viewer_convert_zip')}</span>
                <input
                  type="file"
                  accept=".zip,application/zip"
                  onChange={(e) => void handleBatchConvertZip(e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="no-print p-3 rounded border border-border-subtle bg-bg-secondary flex flex-col space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-code text-[11px] text-fg-muted">{t('viewer_source_label')}</span>
            <button
              type="button"
              onClick={() => setShowSourceHelp(!showSourceHelp)}
              title={t('viewer_source_help')}
              className="text-accent-cyan hover:text-accent-purple cursor-pointer shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          </div>

          {showSourceHelp && (
            <p className="p-2 rounded border border-accent-cyan/30 bg-bg-primary font-code text-[11px] text-fg-secondary leading-relaxed">
              {t('viewer_source_help')}
            </p>
          )}

          <textarea
            value={rawText}
            onChange={(e) => handleTextChange(e.target.value)}
            rows={14}
            className="w-full flex-1 p-3 rounded border border-border-subtle bg-bg-primary font-code text-xs text-fg-primary outline-none focus:border-accent-cyan resize-y"
          />
        </section>

        {/* Область партитуры (при печати — только чёрно-белый текст с аккордами) */}
        <section className="lg:col-span-2 p-4 sm:p-6 rounded border border-border-subtle bg-bg-secondary space-y-3 relative print-bw-clean print-sheet-container">
          <div className="no-print flex justify-end mb-1">
            <button
              type="button"
              onClick={() => window.print()}
              title={t('viewer_print')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-purple cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('viewer_print')}</span>
            </button>
          </div>

          {selectedPopupChord && popupVoicing && (
            <div className="no-print float-right ml-4 mb-2 p-2 rounded border border-accent-purple bg-bg-primary">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedPopupChord(null)}
                  className="font-code text-[10px] text-fg-muted hover:text-accent-red cursor-pointer"
                >
                  [×]
                </button>
              </div>
              <ChordDiagramSvg
                symbol={applyCapoToChord(selectedPopupChord, capoFret)}
                voicing={popupVoicing}
                tuningStrings={activeStrings}
                leftHanded={leftHanded}
                compact
                showLike
              />
            </div>
          )}

          {parsedLines.map((line, lineIdx) => {
            if (line.type === 'empty') {
              return <div key={`empty-${lineIdx}`} className="h-3 print-empty-line" />;
            }
            if (line.type === 'meta') {
              return (
                <div
                  key={`meta-${lineIdx}`}
                  className="font-code text-sm font-bold text-accent-purple"
                >
                  {line.metaKey === 'title'
                    ? line.metaValue
                    : `[${line.metaKey}: ${line.metaValue}]`}
                </div>
              );
            }
            return (
              <div
                key={`lyric-${lineIdx}`}
                className="flex flex-wrap items-end leading-relaxed print-lyric-line"
              >
                {line.segments.map((seg, segIdx) => {
                  const displayChord = seg.chord ? applyCapoToChord(seg.chord, capoFret) : null;
                  const activeCoords =
                    isSongPlaying && activeSongChordIndex >= 0
                      ? songChordSequence.at(activeSongChordIndex)
                      : undefined;
                  const isCurrentChord =
                    activeCoords !== undefined &&
                    activeCoords.lineIdx === lineIdx &&
                    activeCoords.segIdx === segIdx;

                  return (
                    <span
                      key={`seg-${segIdx}`}
                      className="inline-flex flex-col mr-0.5 print-lyric-line"
                    >
                      <span className="h-5 flex items-center print-chord-slot">
                        {displayChord && (
                          <button
                            type="button"
                            onClick={() => setSelectedPopupChord(seg.chord)}
                            className={`font-code text-xs font-bold cursor-pointer px-1 rounded transition-colors print-chord-slot ${
                              isCurrentChord
                                ? 'bg-accent-green text-bg-primary shadow-sm'
                                : 'text-accent-cyan hover:text-accent-orange'
                            }`}
                          >
                            {displayChord}
                          </button>
                        )}
                      </span>
                      <span className="font-code text-sm whitespace-pre text-fg-primary print-lyric-text">
                        {seg.text || ' '}
                      </span>
                    </span>
                  );
                })}
              </div>
            );
          })}
        </section>
      </div>

      {/* Нижний блок "Мои песни" — по 1 песне на строку + экспорт/импорт ZIP */}
      <section className="no-print p-4 rounded border border-border-subtle bg-bg-secondary space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-code text-xs font-bold text-accent-cyan">
            {t('viewer_my_songs')} ({orderedMySongs.length})
          </h3>

          <div className="flex items-center gap-2">
            {orderedMySongs.length > 0 && (
              <button
                type="button"
                onClick={handleExportAllZip}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-purple cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>{t('viewer_export_zip')}</span>
              </button>
            )}
            <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-cyan cursor-pointer">
              <FolderUp className="w-3.5 h-3.5" />
              <span>{t('viewer_import_zip')}</span>
              <input
                type="file"
                accept=".zip,application/zip"
                onChange={(e) => void handleImportAllZip(e)}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {orderedMySongs.length === 0 ? (
          <p className="font-code text-xs text-fg-muted py-2">
            {locale === 'ru'
              ? 'Сохранённых песен пока нет. Нажмите «Новая песня» или откройте файл с диска.'
              : 'No saved songs yet. Click "New Song" or open a local file.'}
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {orderedMySongs.map((sh) => {
              const isSelected = currentId === sh.id;
              return (
                <div
                  key={sh.id}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded border font-code text-xs ${
                    isSelected
                      ? 'border-accent-purple bg-bg-tertiary text-fg-primary font-semibold'
                      : 'border-border-subtle bg-bg-primary text-fg-secondary hover:border-border-strong'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleStarSheet(sh.id)}
                    title="В избранное"
                    className={`mr-2.5 cursor-pointer ${
                      sh.isStarred ? 'text-accent-yellow' : 'text-fg-muted hover:text-accent-yellow'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" fill={sh.isStarred ? 'currentColor' : 'none'} />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (isSongPlaying) {
                        jamRhythmEngine.stop();
                        setIsSongPlaying(false);
                        setIsSongPaused(false);
                        setActiveSongChordIndex(-1);
                      }
                      markSheetOpened(sh.id);
                      setCurrentId(sh.id);
                      setRawText(sh.content);
                      setTranspose(0);
                      setSongPlayMode(sh.playMode ?? 'strum');
                      setSongPatternId(sh.strumPatternId ?? 'island');
                      setSongPickPatternId(sh.pickPatternId ?? 'pick-forward');
                    }}
                    className="truncate text-left flex-1 cursor-pointer"
                  >
                    {sh.title}
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteLocalSheet(sh.id)}
                    title="Удалить"
                    className="text-fg-muted hover:text-accent-red ml-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
