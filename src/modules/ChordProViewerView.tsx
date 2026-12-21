import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Contrast,
  Download,
  FilePlus,
  FolderUp,
  Frame,
  HelpCircle,
  LayoutGrid,
  Loader2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  Printer,
  Repeat,
  Rows3,
  Search,
  Settings,
  Square,
  Star,
  Tag,
  Trash2,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { type ChangeEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { FINGERPICKING_PATTERNS } from '../audio/fingerpicking-patterns';
import { jamRhythmEngine } from '../audio/rhythm-scheduler';
import { REAL_STRUM_PATTERNS } from '../audio/strum-patterns';
import { screenWakeLock } from '../audio/wake-lock';
import { ChordDiagramSvg } from '../components/ChordDiagramSvg';
import { ChordProSheetRenderer } from '../components/ChordProSheetRenderer';
import { ChordProToolbar } from '../components/ChordProToolbar';
import { MetronomeControl } from '../components/MetronomeControl';
import { type DropdownOptionItem, SearchableDropdown } from '../components/SearchableDropdown';
import { SongMetadataPanel } from '../components/SongMetadataPanel';
import { getRhythmPatternTooltip } from '../data/rhythm-descriptions';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { generateChordVoicings } from '../theory/chord-generator';
import { applyCapoToChord } from '../theory/chord-substitutions';
import {
  applyTransposeAndCapoToSongText,
  formatTextToChordProDocument,
  parseChordProContent,
} from '../theory/chordpro-parser';
import {
  collectAllTagsFromSheets,
  extractChordProMetadata,
  normalizeChordProTagsSyntax,
  removeTagFromChordPro,
} from '../theory/chordpro-tags';
import { buildSongsZipArchive, parseSongsFromZipArchive } from '../theory/chordpro-zip';
import type { ChordVoicing } from '../types/music';
import { resolveTuningStrings } from '../utils/preset-toml';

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
  const hasHydrated = useAppStore((s) => s.hasHydrated);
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
  const favorites = useAppStore((s) => s.favorites);
  const viewerMetronomeSound = useAppStore((s) => s.viewerMetronomeSound);
  const setViewerMetronomeSound = useAppStore((s) => s.setViewerMetronomeSound);
  const viewerMetronomeVisual = useAppStore((s) => s.viewerMetronomeVisual);
  const setViewerMetronomeVisual = useAppStore((s) => s.setViewerMetronomeVisual);
  const lyricFontSize = useAppStore((s) => s.viewerLyricFontSize);
  const setLyricFontSize = useAppStore((s) => s.setViewerLyricFontSize);
  const scrollSpeed = useAppStore((s) => s.viewerScrollSpeed);
  const setScrollSpeed = useAppStore((s) => s.setViewerScrollSpeed);
  const highContrast = useAppStore((s) => s.viewerHighContrast);
  const setHighContrast = useAppStore((s) => s.setViewerHighContrast);
  const uppercaseLyrics = useAppStore((s) => s.viewerUppercaseLyrics);
  const setUppercaseLyrics = useAppStore((s) => s.setViewerUppercaseLyrics);
  const authorZebraLines = useAppStore((s) => s.viewerAuthorZebraLines);
  const setAuthorZebraLines = useAppStore((s) => s.setViewerAuthorZebraLines);
  const partyZebraLines = useAppStore((s) => s.viewerPartyZebraLines);
  const setPartyZebraLines = useAppStore((s) => s.setViewerPartyZebraLines);
  const authorBarGrid = useAppStore((s) => s.viewerAuthorBarGrid);
  const setAuthorBarGrid = useAppStore((s) => s.setViewerAuthorBarGrid);
  const partyBarGrid = useAppStore((s) => s.viewerPartyBarGrid);
  const setPartyBarGrid = useAppStore((s) => s.setViewerPartyBarGrid);
  const authorVerseBlocks = useAppStore((s) => s.viewerAuthorVerseBlocks);
  const setAuthorVerseBlocks = useAppStore((s) => s.setViewerAuthorVerseBlocks);
  const partyVerseBlocks = useAppStore((s) => s.viewerPartyVerseBlocks);
  const setPartyVerseBlocks = useAppStore((s) => s.setViewerPartyVerseBlocks);
  const saveAnalysisResult = useAppStore((s) => s.saveAnalysisResult);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const recentSheetIds = useAppStore((s) => s.recentSheetIds);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const customTunings = useAppStore((s) => s.customTunings);

  const activeStrings = useMemo(
    () => resolveTuningStrings(tuningId, customStrings, customTunings),
    [tuningId, customStrings, customTunings],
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
  const [rawText, setRawText] = useState<string>(() =>
    normalizeChordProTagsSyntax(initialSheet?.content ?? OPEN_DEMO_SONG),
  );
  const [transpose, setTranspose] = useState(0);
  const [capoFret, setCapoFret] = useState(0);

  // Всплывающая карточка аккорда над строкой текста (не раздвигает текст)
  const [popupTarget, setPopupTarget] = useState<{
    chord: string;
    lineIdx: number;
    segIdx: number;
  } | null>(null);

  // Настройки чтения для телефонов и планшетов
  const [autoScroll, setAutoScroll] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSongChordsPanel, setShowSongChordsPanel] = useState(true);

  const [viewerMode, setViewerMode] = useState<'author' | 'party'>('author');
  const [showConvertPanel, setShowConvertPanel] = useState(false);
  const [showSourceHelp, setShowSourceHelp] = useState(false);
  const [showSongSettings, setShowSongSettings] = useState(false);
  const [showZipExportSettings, setShowZipExportSettings] = useState(false);
  const [zipTagsAsFolders, setZipTagsAsFolders] = useState(true);
  const [showZipImportSettings, setShowZipImportSettings] = useState(false);
  const [zipFolderAsTag, setZipFolderAsTag] = useState(true);
  const [selectedTagFilter, setSelectedTagFilter] = useState<string | null>(null);
  const [pendingTagDeletes, setPendingTagDeletes] = useState<Record<string, number>>({});
  const [isConvertingZip, setIsConvertingZip] = useState(false);

  // Поиск и пагинация в блоке "Мои песни"
  const [songSearchQuery, setSongSearchQuery] = useState('');
  const [showAllSongs, setShowAllSongs] = useState(false);

  // Сохранённые пользователем аппликатуры для текущей песни (ключ: символ аккорда, значение: "0-0-0-3")
  const [songCustomVoicings, setSongCustomVoicings] = useState<Record<string, string>>(
    () => initialSheet?.customVoicings ?? {},
  );

  // Состояние встроенного плеера аккордов текущей песни
  const [songPlayMode, setSongPlayMode] = useState<'strum' | 'pick'>(
    () => initialSheet?.playMode ?? 'strum',
  );
  const [songPatternId, setSongPatternId] = useState<string>(
    () => initialSheet?.strumPatternId ?? 'island',
  );
  const [songPickPatternId, setSongPickPatternId] = useState<string>(
    () => initialSheet?.pickPatternId ?? 'pick-forward',
  );
  const [isSongPlaying, setIsSongPlaying] = useState<boolean>(false);
  const [isSongPaused, setIsSongPaused] = useState<boolean>(false);
  const [activeSongChordIndex, setActiveSongChordIndex] = useState<number>(-1);
  const [songSubBeatIndex, setSongSubBeatIndex] = useState<number>(0);

  const sheetContainerRef = useRef<HTMLElement | null>(null);
  const firstSongLineRef = useRef<HTMLDivElement | null>(null);
  const lastLyricLineRef = useRef<HTMLDivElement | null>(null);

  // Восстанавливаем последнюю выбранную песню после загрузки IndexedDB при перезагрузке страницы
  const didSyncHydratedSheetRef = useRef<boolean>(hasHydrated);

  useEffect(() => {
    if (!hasHydrated || didSyncHydratedSheetRef.current) return;
    didSyncHydratedSheetRef.current = true;

    const sortedSheets = [...localSheets].sort((a, b) => {
      if (a.isStarred !== b.isStarred) return a.isStarred ? -1 : 1;
      return (b.lastOpenedAt ?? b.updatedAt) - (a.lastOpenedAt ?? a.updatedAt);
    });
    initialOrderRef.current = sortedSheets.map((s) => s.id);

    const targetSheet =
      (activeSheetId ? localSheets.find((s) => s.id === activeSheetId) : undefined) ??
      sortedSheets.at(0);

    if (targetSheet) {
      setCurrentId(targetSheet.id);
      setRawText(normalizeChordProTagsSyntax(targetSheet.content));
      setSongCustomVoicings(targetSheet.customVoicings ?? {});
      setSongPlayMode(targetSheet.playMode ?? 'strum');
      setSongPatternId(targetSheet.strumPatternId ?? 'island');
      setSongPickPatternId(targetSheet.pickPatternId ?? 'pick-forward');
    }
  }, [hasHydrated, localSheets, activeSheetId]);

  // Карта отложенного удаления песен: { [sheetId]: remainingSeconds (5..0) }
  const [pendingDeletes, setPendingDeletes] = useState<Record<string, number>>({});
  const [collapsingIds, setCollapsingIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const activeIds = Object.keys(pendingDeletes);
    if (activeIds.length === 0) return;

    const interval = window.setInterval(() => {
      setPendingDeletes((prev) => {
        const next: Record<string, number> = {};
        const finishedIds: string[] = [];

        for (const [id, sec] of Object.entries(prev)) {
          if (sec <= 1) {
            finishedIds.push(id);
          } else {
            next[id] = sec - 1;
          }
        }

        if (finishedIds.length > 0) {
          setCollapsingIds((cPrev) => {
            const cNext = { ...cPrev };
            for (const fid of finishedIds) cNext[fid] = true;
            return cNext;
          });
          window.setTimeout(() => {
            for (const fid of finishedIds) {
              deleteLocalSheet(fid);
            }
            setCollapsingIds((cPrev) => {
              const cNext = { ...cPrev };
              for (const fid of finishedIds) delete cNext[fid];
              return cNext;
            });
          }, 280);
        }

        return next;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [pendingDeletes, deleteLocalSheet]);

  const scheduleDeleteSheet = (id: string): void => {
    setPendingDeletes((prev) => ({ ...prev, [id]: 5 }));
  };

  const cancelDeleteSheet = (id: string): void => {
    setPendingDeletes((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  // Отложенное удаление тега из всех песен с возможностью отмены (5 секунд)
  useEffect(() => {
    const activeTags = Object.keys(pendingTagDeletes);
    if (activeTags.length === 0) return;

    const timer = window.setInterval(() => {
      setPendingTagDeletes((prev) => {
        const next: Record<string, number> = {};
        const finishedTags: string[] = [];

        for (const [tag, sec] of Object.entries(prev)) {
          if (sec <= 1) finishedTags.push(tag);
          else next[tag] = sec - 1;
        }

        if (finishedTags.length > 0) {
          const state = useAppStore.getState();
          for (const tagToDel of finishedTags) {
            for (const sheet of state.localSheets) {
              const cleaned = removeTagFromChordPro(sheet.content, tagToDel);
              if (cleaned !== sheet.content) {
                upsertLocalSheet({ ...sheet, content: cleaned });
              }
            }
            setRawText((prevRaw) => removeTagFromChordPro(prevRaw, tagToDel));
            setSelectedTagFilter((curr) =>
              curr && curr.toLowerCase() === tagToDel.toLowerCase() ? null : curr,
            );
          }
        }

        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [pendingTagDeletes, upsertLocalSheet]);

  const scheduleDeleteTag = (tag: string): void => {
    setPendingTagDeletes((prev) => ({ ...prev, [tag]: 5 }));
  };

  const cancelDeleteTag = (tag: string): void => {
    setPendingTagDeletes((prev) => {
      const next = { ...prev };
      delete next[tag];
      return next;
    });
  };

  const allAvailableTags = useMemo(
    () => collectAllTagsFromSheets(localSheets, recentSheetIds),
    [localSheets, recentSheetIds],
  );

  // Закрытие всплывающей карточки аккорда по клику в любое пустое место
  useEffect(() => {
    if (!popupTarget) return;
    const handleOutsideClick = (): void => {
      setPopupTarget(null);
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, [popupTarget]);

  // Синхронизация состояния полноэкранного режима при выходе через системную клавишу Esc или жест
  useEffect(() => {
    const onFsChange = (): void => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isFullscreen]);

  // Горячие клавиши автоскролла: Alt+S (старт/стоп с текущего места), Alt+R (верхняя строка по центру экрана + старт)
  useEffect(() => {
    const onViewerHotkeys = (e: KeyboardEvent): void => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'KeyS') {
        e.preventDefault();
        setAutoScroll((prev) => !prev);
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        const firstEl = firstSongLineRef.current;
        if (firstEl) {
          const rect = firstEl.getBoundingClientRect();
          const lineCenterY = rect.top + rect.height / 2;
          const viewportCenterY = window.innerHeight / 2;
          const deltaY = lineCenterY - viewportCenterY;

          if (isFullscreen && sheetContainerRef.current) {
            sheetContainerRef.current.scrollBy({ top: deltaY, behavior: 'auto' });
          } else {
            window.scrollBy({ top: deltaY, behavior: 'auto' });
          }
        }
        setAutoScroll(true);
      }
    };

    window.addEventListener('keydown', onViewerHotkeys);
    return () => window.removeEventListener('keydown', onViewerHotkeys);
  }, [isFullscreen]);

  // Блокирует прокрутку подложки, пока открыт полноэкранный слой на телефоне
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  /**
   * Переключает полноэкранный режим партитуры с нативным API и CSS-фолбэком для телефонов.
   */
  const toggleFullscreenMode = async (): Promise<void> => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      const docEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      try {
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen();
        } else if (docEl.webkitRequestFullscreen) {
          await docEl.webkitRequestFullscreen();
        }
      } catch {
        // На мобильных браузерах работает CSS-режим fixed inset-0
      }
    } else {
      setIsFullscreen(false);
      const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Игнорируем ошибку выхода
      }
    }
  };

  // Автоскролл с шагом >= 1px (не теряется на мобильных экранах с дробным DPR)
  useEffect(() => {
    if (!autoScroll) {
      void screenWakeLock.release();
      return;
    }
    void screenWakeLock.request();

    const pxPerSec = (10 + scrollSpeed * 7) * 0.5;
    let carryPx = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const stepScroll = (now: number): void => {
      const dtSec = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const lastEl = lastLyricLineRef.current;
      if (lastEl) {
        const rect = lastEl.getBoundingClientRect();
        const lineCenterY = rect.top + rect.height / 2;
        if (lineCenterY <= window.innerHeight / 2) {
          setAutoScroll(false);
          return;
        }
      }

      carryPx += pxPerSec * dtSec;
      const wholePx = Math.floor(carryPx);
      if (wholePx >= 1) {
        carryPx -= wholePx;
        const box = sheetContainerRef.current;
        if (isFullscreen && box) {
          const before = box.scrollTop;
          box.scrollTop = before + wholePx;
          if (box.scrollTop === before) {
            window.scrollBy(0, wholePx);
          }
        } else {
          window.scrollBy(0, wholePx);
        }
      }

      rafId = requestAnimationFrame(stepScroll);
    };

    rafId = requestAnimationFrame(stepScroll);
    return () => {
      cancelAnimationFrame(rafId);
      void screenWakeLock.release();
    };
  }, [autoScroll, scrollSpeed, isFullscreen]);

  // Универсальное сохранение карточки текущей песни в IndexedDB
  const saveCurrentSheetState = (overrides?: {
    text?: string;
    playMode?: 'strum' | 'pick';
    strumId?: string;
    pickId?: string;
    voicingsMap?: Record<string, string>;
  }): void => {
    const nextText = overrides?.text ?? rawText;
    const nextMode = overrides?.playMode ?? songPlayMode;
    const nextStrumId = overrides?.strumId ?? songPatternId;
    const nextPickId = overrides?.pickId ?? songPickPatternId;
    const nextVoicings = overrides?.voicingsMap ?? songCustomVoicings;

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
      playMode: nextMode,
      strumPatternId: nextStrumId,
      pickPatternId: nextPickId,
      customVoicings: nextVoicings,
    });
  };

  const handleTextChange = (nextText: string): void => {
    const normalized = normalizeChordProTagsSyntax(nextText);
    setRawText(normalized);
    saveCurrentSheetState({ text: normalized });
  };

  const handleApplyTransposeAndCapo = (): void => {
    if (transpose === 0) return;
    const updatedText = applyTransposeAndCapoToSongText(rawText, transpose, 0);
    setTranspose(0);
    setPopupTarget(null);
    handleTextChange(updatedText);
  };

  const parsedLines = useMemo(() => parseChordProContent(rawText, transpose), [rawText, transpose]);

  /**
   * Возвращает отсортированный список аппликатур для аккорда, ставя лайкнутые в текущем строе на первое место.
   */
  const getPrioritizedVoicings = (chordSymbol: string): ChordVoicing[] => {
    const generated = generateChordVoicings(chordSymbol, activeStrings, 10);
    if (generated.length <= 1) return generated;

    const likedFretsSet = new Set(
      favorites
        .filter((f) => f.symbol === chordSymbol && f.tuningId === tuningId)
        .map((f) => f.frets.join('-')),
    );

    if (likedFretsSet.size === 0) return generated;

    const liked: ChordVoicing[] = [];
    const regular: ChordVoicing[] = [];
    for (const v of generated) {
      if (likedFretsSet.has(v.frets.join('-'))) {
        liked.push(v);
      } else {
        regular.push(v);
      }
    }
    return Array.of(...liked, ...regular);
  };

  /**
   * Возвращает активную аппликатуру для аккорда с учётом выбора пользователя для этой песни.
   */
  const resolveChordVoicingForSong = (
    chordSymbol: string,
  ): {
    voicing: ChordVoicing | null;
    allVoicings: ChordVoicing[];
    currentIndex: number;
  } => {
    const all = getPrioritizedVoicings(chordSymbol);
    if (all.length === 0) {
      return { voicing: null, allVoicings: [], currentIndex: 0 };
    }
    const savedFretsStr = songCustomVoicings[chordSymbol];
    if (savedFretsStr) {
      const foundIdx = all.findIndex((v) => v.frets.join('-') === savedFretsStr);
      if (foundIdx >= 0) {
        return { voicing: all.at(foundIdx) ?? null, allVoicings: all, currentIndex: foundIdx };
      }
    }
    return { voicing: all.at(0) ?? null, allVoicings: all, currentIndex: 0 };
  };

  /**
   * Переключает вариацию аппликатуры аккорда (< или >) и сохраняет выбор для текущей песни в базу.
   */
  const cycleChordVoicingForSong = (chordSymbol: string, delta: -1 | 1): void => {
    const { allVoicings, currentIndex } = resolveChordVoicingForSong(chordSymbol);
    if (allVoicings.length <= 1) return;
    const nextIdx = (currentIndex + delta + allVoicings.length) % allVoicings.length;
    const chosen = allVoicings.at(nextIdx);
    if (!chosen) return;

    const nextMap = { ...songCustomVoicings, [chordSymbol]: chosen.frets.join('-') };
    setSongCustomVoicings(nextMap);
    saveCurrentSheetState({ voicingsMap: nextMap });
  };

  // Уникальные аккорды текущей песни (с учётом транспонирования и каподастра) для панели над текстом
  const uniqueSongChords = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const line of parsedLines) {
      if (line.type !== 'lyric') continue;
      for (const seg of line.segments) {
        if (!seg.chord) continue;
        const effective = applyCapoToChord(seg.chord, capoFret);
        if (!seen.has(effective)) {
          seen.add(effective);
          list.push(effective);
        }
      }
    }
    return list;
  }, [parsedLines, capoFret]);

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
      setSongSubBeatIndex(0);
      return;
    }

    if (songChordSequence.length === 0) return;

    const bars = songChordSequence.map((item) => ({
      id: `song-bar-${item.barIdx}`,
      symbol: item.symbol,
      roman: '•',
      voicing: resolveChordVoicingForSong(item.symbol).voicing,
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
      metronomeEnabled: viewerMetronomeSound,
      onTick: (state) => {
        setActiveSongChordIndex(state.barIndex);
        setSongSubBeatIndex(state.subBeatIndex);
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

  const handleToggleSongMetronomeSound = (): void => {
    const next = !viewerMetronomeSound;
    setViewerMetronomeSound(next);
    jamRhythmEngine.setMetronomeEnabled(next);
  };

  // Поиск и фильтрация в блоке "Мои песни" с учётом выбранного тега
  const filteredMySongs = useMemo(() => {
    const orderMap = new Map<string, number>();
    for (const [idx, id] of initialOrderRef.current.entries()) {
      orderMap.set(id, idx);
    }

    const byTag = selectedTagFilter
      ? localSheets.filter((sheet) =>
          extractChordProMetadata(sheet.content).tags.some(
            (tItem) => tItem.toLowerCase() === selectedTagFilter.toLowerCase(),
          ),
        )
      : localSheets;

    const q = songSearchQuery.trim().toLowerCase();
    if (!q) {
      return [...byTag].sort((a, b) => {
        const idxA = orderMap.get(a.id) ?? 9999;
        const idxB = orderMap.get(b.id) ?? 9999;
        return idxA - idxB;
      });
    }

    const scored = byTag
      .map((sheet) => {
        const titleMatch = sheet.title.toLowerCase().includes(q);
        const bodyMatch = sheet.content.toLowerCase().includes(q);
        if (!titleMatch && !bodyMatch) return null;

        const matchRank = titleMatch ? 1 : 0;
        const starRank = sheet.isStarred ? 1 : 0;
        return { sheet, matchRank, starRank };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    scored.sort((a, b) => {
      if (a.matchRank !== b.matchRank) return b.matchRank - a.matchRank;
      if (a.starRank !== b.starRank) return b.starRank - a.starRank;
      const idxA = orderMap.get(a.sheet.id) ?? 9999;
      const idxB = orderMap.get(b.sheet.id) ?? 9999;
      return idxA - idxB;
    });

    return scored.map((s) => s.sheet);
  }, [localSheets, songSearchQuery, selectedTagFilter]);

  const visibleMySongs =
    songSearchQuery.trim().length > 0 || showAllSongs
      ? filteredMySongs
      : filteredMySongs.slice(0, 15);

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
    setSongCustomVoicings({});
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
    setSongCustomVoicings({});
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

  const handleExportAllZip = (): void => {
    if (localSheets.length === 0) return;
    const zipped = buildSongsZipArchive(localSheets, {
      mapTagsToFolders: zipTagsAsFolders,
    });
    const strictBytes = new Uint8Array(zipped);
    const blob = new Blob(Array.of(strictBytes), { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ukechords-songs.zip';
    link.click();
    URL.revokeObjectURL(url);
    setShowZipExportSettings(false);
  };

  const handleImportAllZip = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.item(0);
    if (!file) return;
    e.target.value = '';
    const bytes = new Uint8Array(await file.arrayBuffer());
    const imported = parseSongsFromZipArchive(bytes, {
      convertFoldersToTags: zipFolderAsTag,
      archiveFileName: file.name,
    });

    if (imported.length > 0) {
      for (const item of imported) {
        initialOrderRef.current = Array.of(item.id, ...initialOrderRef.current);
      }
      importLocalSheetsBatch(imported);
      const firstImported = imported.at(0);
      if (firstImported) {
        setCurrentId(firstImported.id);
        setRawText(firstImported.content);
        setTranspose(0);
        setSongCustomVoicings({});
      }
      setShowZipImportSettings(false);
    }
  };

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
        selectedVoicing: resolveChordVoicingForSong(sym).voicing,
        allVoicings: [],
      })),
    });
    setActiveTab('jam');
  };

  const handleConvertCurrentToCho = (): void => {
    const existing = localSheets.find((s) => s.id === currentId);
    const converted = formatTextToChordProDocument(rawText, existing?.title ?? 'Untitled Song');
    handleTextChange(converted);
  };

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

      await new Promise((resolve) => window.setTimeout(resolve, 3000));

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

  const isPartyMode = viewerMode === 'party';
  const zebraLines = isPartyMode ? partyZebraLines : authorZebraLines;
  const toggleZebraLines = (): void => {
    if (isPartyMode) {
      setPartyZebraLines(!partyZebraLines);
    } else {
      setAuthorZebraLines(!authorZebraLines);
    }
  };
  const barGrid = isPartyMode ? partyBarGrid : authorBarGrid;
  const toggleBarGrid = (): void => {
    if (isPartyMode) {
      setPartyBarGrid(!partyBarGrid);
    } else {
      setAuthorBarGrid(!authorBarGrid);
    }
  };
  const verseBlocks = isPartyMode ? partyVerseBlocks : authorVerseBlocks;
  const toggleVerseBlocks = (): void => {
    if (isPartyMode) {
      setPartyVerseBlocks(!partyVerseBlocks);
    } else {
      setAuthorVerseBlocks(!authorVerseBlocks);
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

      {/* Переключатель режимов интерфейса: Автор / Вечеринка */}
      <div className="no-print flex items-center justify-between gap-2">
        <div className="inline-flex rounded border border-border-subtle bg-bg-secondary p-0.5 font-code text-xs">
          <button
            type="button"
            onClick={() => setViewerMode('author')}
            className={`px-3 py-1 rounded cursor-pointer ${
              !isPartyMode
                ? 'bg-accent-purple text-bg-primary font-bold'
                : 'text-fg-muted hover:text-fg-primary'
            }`}
          >
            {t('viewer_mode_author')}
          </button>
          <button
            type="button"
            onClick={() => setViewerMode('party')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded cursor-pointer ${
              isPartyMode
                ? 'bg-accent-orange text-bg-primary font-bold'
                : 'text-fg-muted hover:text-fg-primary'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{t('viewer_mode_party')}</span>
          </button>
        </div>
      </div>

      <section className="no-print p-3.5 rounded border border-border-subtle bg-bg-secondary space-y-3">
        {/* Первая линия кнопок */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {!isPartyMode && (
              <>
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

                <button
                  type="button"
                  onClick={handleExportCho}
                  title={t('viewer_download_btn')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-purple cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('viewer_download_btn')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowConvertPanel(!showConvertPanel)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-accent-cyan hover:border-accent-cyan cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{t('viewer_convert_btn')}</span>
                </button>
              </>
            )}

            <div className="inline-flex flex-wrap items-center gap-1.5 bg-bg-primary border border-border-subtle rounded px-2 py-1 font-code text-xs">
              <div className="inline-flex items-center gap-1 pr-1.5 border-r border-border-subtle/70">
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

              <div className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setTranspose((v) => v - 1)}
                  className="px-1.5 py-0.5 text-fg-secondary hover:text-accent-orange cursor-pointer"
                  title={t('viewer_transpose_down')}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <span className="w-8 text-center text-accent-cyan font-bold select-none">
                  {transpose > 0 ? `+${transpose}` : transpose}
                </span>
                <button
                  type="button"
                  onClick={() => setTranspose((v) => v + 1)}
                  className="px-1.5 py-0.5 text-fg-secondary hover:text-accent-orange cursor-pointer"
                  title={t('viewer_transpose_up')}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
              </div>

              <span data-tip={t('viewer_apply_transpose_capo')} className="inline-flex">
                <button
                  type="button"
                  disabled={transpose === 0}
                  onClick={handleApplyTransposeAndCapo}
                  aria-label={t('viewer_apply_transpose_capo')}
                  className="p-1 rounded bg-accent-green text-bg-primary hover:opacity-90 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </button>
              </span>
            </div>

            {!isPartyMode && (
              <button
                type="button"
                onClick={handleSendSongToLooper}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-accent-orange text-bg-primary font-code text-xs font-bold hover:opacity-90 cursor-pointer"
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{t('viewer_send_to_jam')}</span>
              </button>
            )}
          </div>
        </div>

        {!isPartyMode && showConvertPanel && (
          <div className="pt-2.5 border-t border-border-subtle/70 flex flex-wrap items-center justify-between gap-3 font-code text-xs">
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

        {/* Вторая линия кнопок: встроенный плеер, визуальный метроном */}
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

            <MetronomeControl
              soundEnabled={viewerMetronomeSound}
              visualEnabled={viewerMetronomeVisual}
              isPlaying={isSongPlaying && !isSongPaused}
              subBeatIndex={songSubBeatIndex}
              onToggleSound={handleToggleSongMetronomeSound}
              onToggleVisual={() => setViewerMetronomeVisual(!viewerMetronomeVisual)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5 font-code text-xs">
              <button
                type="button"
                onClick={() => {
                  setSongPlayMode('strum');
                  saveCurrentSheetState({ playMode: 'strum' });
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
                  saveCurrentSheetState({ playMode: 'pick' });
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

            <div className="flex flex-wrap items-center gap-1.5 font-code text-xs">
              <span className="text-fg-muted">
                {songPlayMode === 'strum' ? t('jam_pattern') : t('jam_mode_pick')}:
              </span>
              {songPlayMode === 'strum' ? (
                <SearchableDropdown
                  autoWidth
                  options={Array.of<DropdownOptionItem>(
                    ...customStrums.map((pat) => ({
                      value: pat.id,
                      label: `★ ${pat.name}`,
                    })),
                    ...REAL_STRUM_PATTERNS.map((pat) => ({
                      value: pat.id,
                      label: pat.name,
                      tooltip: getRhythmPatternTooltip(pat.id, 'strum', locale),
                    })),
                  )}
                  value={songPatternId}
                  onChange={(nextId) => {
                    setSongPatternId(nextId);
                    saveCurrentSheetState({ strumId: nextId });
                  }}
                  searchPlaceholder={t('dropdown_search_placeholder')}
                  triggerClassName="w-[225px] sm:w-[260px]"
                  maxHeightClassName="max-h-72"
                  triggerTooltip={(() => {
                    const pat = REAL_STRUM_PATTERNS.find((p) => p.id === songPatternId);
                    if (!pat) return undefined;
                    const desc = getRhythmPatternTooltip(pat.id, 'strum', locale);
                    return desc ? `${pat.name}\n\n${desc}` : pat.name;
                  })()}
                />
              ) : (
                <SearchableDropdown
                  autoWidth
                  options={Array.of<DropdownOptionItem>(
                    ...customPicks.map((pat) => ({
                      value: pat.id,
                      label: `★ ${pat.name}`,
                    })),
                    ...FINGERPICKING_PATTERNS.map((pat) => ({
                      value: pat.id,
                      label: pat.name,
                      tooltip: getRhythmPatternTooltip(pat.id, 'pick', locale),
                    })),
                  )}
                  value={songPickPatternId}
                  onChange={(nextId) => {
                    setSongPickPatternId(nextId);
                    saveCurrentSheetState({ pickId: nextId });
                  }}
                  searchPlaceholder={t('dropdown_search_placeholder')}
                  triggerClassName="w-[225px] sm:w-[260px]"
                  maxHeightClassName="max-h-72"
                  triggerTooltip={(() => {
                    const pat = FINGERPICKING_PATTERNS.find((p) => p.id === songPickPatternId);
                    if (!pat) return undefined;
                    const desc = getRhythmPatternTooltip(pat.id, 'pick', locale);
                    return desc ? `${pat.name}\n\n${desc}` : pat.name;
                  })()}
                />
              )}
            </div>
          </div>
        </div>

        <ChordProToolbar
          autoScroll={autoScroll}
          onToggleAutoScroll={() => setAutoScroll(!autoScroll)}
          scrollSpeed={scrollSpeed}
          onChangeScrollSpeed={setScrollSpeed}
          lyricFontSize={lyricFontSize}
          onChangeLyricFontSize={setLyricFontSize}
          highContrast={highContrast}
          onToggleHighContrast={() => setHighContrast(!highContrast)}
          uppercaseLyrics={uppercaseLyrics}
          onToggleUppercaseLyrics={() => setUppercaseLyrics(!uppercaseLyrics)}
          zebraLines={zebraLines}
          onToggleZebraLines={toggleZebraLines}
          barGrid={barGrid}
          onToggleBarGrid={toggleBarGrid}
          verseBlocks={verseBlocks}
          onToggleVerseBlocks={toggleVerseBlocks}
          onEnterFullscreen={() => void toggleFullscreenMode()}
        />
      </section>

      <div className={`grid grid-cols-1 ${isPartyMode ? '' : 'lg:grid-cols-3'} gap-4`}>
        {!isPartyMode && (
          <section className="no-print p-3 rounded border border-border-subtle bg-bg-secondary flex flex-col space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="font-code text-[11px] text-fg-muted">
                {t('viewer_source_label')}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowSongSettings(!showSongSettings)}
                  data-tip={t('viewer_song_settings_title')}
                  aria-label={t('viewer_song_settings_title')}
                  className={`p-0.5 rounded cursor-pointer ${
                    showSongSettings
                      ? 'text-accent-purple'
                      : 'text-fg-muted hover:text-accent-purple'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowSourceHelp(!showSourceHelp)}
                  data-tip={t('viewer_source_help')}
                  aria-label={t('viewer_source_help')}
                  className="text-accent-cyan hover:text-accent-purple cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {showSongSettings && (
              <SongMetadataPanel
                rawText={rawText}
                existingTags={allAvailableTags.map((item) => item.tag)}
                onChangeText={handleTextChange}
              />
            )}

            {showSourceHelp && (
              <p className="p-2 rounded border border-accent-cyan/30 bg-bg-primary font-code text-[11px] text-fg-secondary leading-relaxed">
                {t('viewer_source_help')}
              </p>
            )}

            <textarea
              value={rawText}
              onChange={(e) => handleTextChange(e.target.value)}
              rows={14}
              className="w-full flex-1 p-3 rounded border border-border-subtle bg-bg-primary font-code text-xs text-fg-primary outline-none focus:border-accent-cyan resize-none"
            />
          </section>
        )}

        {/* Область партитуры (Высокий контраст, Полноэкранный режим на телефоне/планшете и печать A4) */}
        <section
          ref={sheetContainerRef}
          style={{
            ['--print-lyric-size' as string]: `${Math.max(9, lyricFontSize - 3)}px`,
            ['--print-chord-size' as string]: `${Math.max(8, lyricFontSize - 4)}px`,
          }}
          className={`${isPartyMode ? '' : 'lg:col-span-2'} p-4 sm:p-6 rounded border space-y-3 relative print-bw-clean print-sheet-container ${
            isFullscreen
              ? 'fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain rounded-none border-none p-4 sm:p-8'
              : ''
          } ${
            highContrast
              ? 'bg-[#000000] text-[#ffffff] border-white/40'
              : 'bg-bg-secondary border-border-subtle'
          }`}
        >
          {isFullscreen ? (
            <div className="no-print sticky top-0 z-40 mb-3 p-2 rounded border border-border-strong bg-bg-secondary/95 backdrop-blur flex flex-wrap items-center justify-between gap-2 font-code text-xs shadow-lg">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleSongPlay()}
                  className={`px-2.5 py-1 rounded font-bold hover:opacity-90 cursor-pointer ${
                    isSongPlaying
                      ? 'bg-accent-red text-bg-primary'
                      : 'bg-accent-green text-bg-primary'
                  }`}
                >
                  {isSongPlaying ? t('jam_stop') : t('jam_play')}
                </button>
                <button
                  type="button"
                  onClick={() => setAutoScroll(!autoScroll)}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    autoScroll
                      ? 'border-accent-green bg-accent-green/15 text-accent-green font-bold'
                      : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-green'
                  }`}
                >
                  {t('viewer_autoscroll')} ({scrollSpeed})
                </button>
                <button
                  type="button"
                  onClick={() => setLyricFontSize(lyricFontSize - 2)}
                  className="px-2 py-1 rounded border border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-cyan cursor-pointer"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setLyricFontSize(lyricFontSize + 2)}
                  className="px-2 py-1 rounded border border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-cyan cursor-pointer"
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={toggleZebraLines}
                  data-tip={t('viewer_zebra_lines')}
                  aria-label={t('viewer_zebra_lines')}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    zebraLines
                      ? 'border-accent-cyan bg-accent-cyan/15 text-accent-cyan font-bold'
                      : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-cyan'
                  }`}
                >
                  <Rows3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={toggleVerseBlocks}
                  data-tip={t('viewer_verse_blocks')}
                  aria-label={t('viewer_verse_blocks')}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    verseBlocks
                      ? 'border-accent-green bg-accent-green/15 text-accent-green font-bold'
                      : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-green'
                  }`}
                >
                  <Frame className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={toggleBarGrid}
                  data-tip={t('viewer_bar_grid')}
                  aria-label={t('viewer_bar_grid')}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    barGrid
                      ? 'border-accent-purple bg-accent-purple/15 text-accent-purple font-bold'
                      : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-purple'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setHighContrast(!highContrast)}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    highContrast
                      ? 'border-white bg-black text-white font-bold'
                      : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-cyan'
                  }`}
                >
                  <Contrast className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setUppercaseLyrics(!uppercaseLyrics)}
                  aria-label={t('viewer_uppercase_hint')}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    uppercaseLyrics
                      ? 'border-accent-orange bg-accent-orange/15 text-accent-orange font-bold'
                      : 'border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-orange'
                  }`}
                >
                  <span>A/a</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => void toggleFullscreenMode()}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-accent-red text-bg-primary font-bold hover:opacity-90 cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>{t('viewer_exit_fullscreen')}</span>
              </button>
            </div>
          ) : (
            <div className="no-print flex items-center justify-between gap-2 mb-1">
              {uniqueSongChords.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowSongChordsPanel(!showSongChordsPanel)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-code text-xs cursor-pointer ${
                    highContrast
                      ? 'border-white/50 bg-[#000000] text-[#ffffff] hover:border-white'
                      : 'border-border-subtle bg-bg-tertiary text-accent-cyan hover:border-accent-cyan'
                  }`}
                >
                  {showSongChordsPanel ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {t('viewer_song_chords_panel')} ({uniqueSongChords.length})
                  </span>
                </button>
              ) : (
                <span />
              )}

              {!isPartyMode ? (
                <button
                  type="button"
                  onClick={() => window.print()}
                  title={t('viewer_print')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-code text-xs cursor-pointer ${
                    highContrast
                      ? 'border-white/50 bg-[#000000] text-[#ffffff] hover:border-white'
                      : 'border-border-subtle bg-bg-tertiary text-fg-primary hover:border-accent-purple'
                  }`}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t('viewer_print')}</span>
                </button>
              ) : (
                <span />
              )}
            </div>
          )}

          {!isFullscreen && showSongChordsPanel && uniqueSongChords.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3 print-bw-clean print-song-chords-strip">
              {uniqueSongChords.map((chordSym) => {
                const { voicing, allVoicings, currentIndex } = resolveChordVoicingForSong(chordSym);
                if (!voicing) return null;

                return (
                  <div
                    key={`panel-chord-${chordSym}`}
                    className="inline-flex flex-col items-center print-bw-clean"
                  >
                    <div className="no-print flex flex-col items-center">
                      <ChordDiagramSvg
                        symbol={chordSym}
                        voicing={voicing}
                        tuningStrings={activeStrings}
                        leftHanded={leftHanded}
                        ultraCompact
                        showLike
                        highContrast={highContrast}
                      />
                    </div>
                    <div className="hidden print:flex flex-col items-center print-bw-clean">
                      <ChordDiagramSvg
                        symbol={chordSym}
                        voicing={voicing}
                        tuningStrings={activeStrings}
                        leftHanded={leftHanded}
                        ultraCompact
                        tightPrintLayout
                        showLike={false}
                      />
                    </div>
                    {allVoicings.length > 1 && (
                      <div
                        className={`no-print mt-1 inline-flex items-center gap-1 font-code text-[10px] ${
                          highContrast ? 'text-[#ffffff]' : 'text-fg-secondary'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => cycleChordVoicingForSong(chordSym, -1)}
                          className={`p-0.5 cursor-pointer ${
                            highContrast ? 'hover:text-white/70' : 'hover:text-accent-cyan'
                          }`}
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                        <span>
                          {currentIndex + 1}/{allVoicings.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => cycleChordVoicingForSong(chordSym, 1)}
                          className={`p-0.5 cursor-pointer ${
                            highContrast ? 'hover:text-white/70' : 'hover:text-accent-cyan'
                          }`}
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <ChordProSheetRenderer
            parsedLines={parsedLines}
            capoFret={capoFret}
            lyricFontSize={lyricFontSize}
            highContrast={highContrast}
            uppercaseLyrics={uppercaseLyrics}
            zebraLines={zebraLines}
            barGrid={barGrid}
            verseBlocks={verseBlocks}
            isSongPlaying={isSongPlaying}
            activeCoords={
              isSongPlaying && activeSongChordIndex >= 0
                ? songChordSequence.at(activeSongChordIndex)
                : undefined
            }
            popupTarget={popupTarget}
            onTogglePopup={setPopupTarget}
            resolveVoicing={resolveChordVoicingForSong}
            onCycleVoicing={cycleChordVoicingForSong}
            activeStrings={activeStrings}
            leftHanded={leftHanded}
            firstLineRef={firstSongLineRef}
            lastLineRef={lastLyricLineRef}
          />
        </section>
      </div>
      {/* Нижний блок "Мои песни" — заголовок, теги, настройки импорта ZIP, поиск и список */}
      <section className="no-print p-4 rounded border border-border-subtle bg-bg-secondary space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedTagFilter(null)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-code text-xs cursor-pointer transition-colors ${
                selectedTagFilter === null
                  ? 'border-accent-orange bg-accent-orange text-bg-primary font-bold'
                  : 'border-accent-orange/45 bg-accent-orange/10 text-accent-orange hover:border-accent-orange'
              }`}
            >
              <span>
                {t('viewer_show_all_songs')} ({localSheets.length})
              </span>
            </button>

            {allAvailableTags.map(({ tag, count }) => {
              const secLeft = pendingTagDeletes[tag];
              const isPendingTagDel = secLeft !== undefined;
              const isActiveFilter =
                selectedTagFilter !== null && selectedTagFilter.toLowerCase() === tag.toLowerCase();

              if (isPendingTagDel) {
                return (
                  <span
                    key={`tag-del-${tag}`}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-accent-red/40 bg-accent-red/10 font-code text-[11px] text-fg-muted"
                  >
                    <span>
                      {t('viewer_tag_deleted')} ({tag})
                    </span>
                    <button
                      type="button"
                      onClick={() => cancelDeleteTag(tag)}
                      className="text-accent-red font-bold hover:underline cursor-pointer"
                    >
                      {t('viewer_undo_delete')} ({secLeft})
                    </button>
                  </span>
                );
              }

              return (
                <span
                  key={`tag-chip-${tag}`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-code text-[11px] transition-colors ${
                    isActiveFilter
                      ? 'border-accent-purple bg-accent-purple text-bg-primary font-bold'
                      : 'border-border-subtle bg-bg-primary text-fg-secondary hover:border-accent-purple'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedTagFilter(isActiveFilter ? null : tag)}
                    className="inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Tag className="w-3 h-3" />
                    <span>
                      {tag} ({count})
                    </span>
                  </button>
                  {!isPartyMode && (
                    <button
                      type="button"
                      onClick={() => scheduleDeleteTag(tag)}
                      title="Удалить тег"
                      className={`ml-0.5 cursor-pointer ${
                        isActiveFilter
                          ? 'text-bg-primary/80 hover:text-bg-primary'
                          : 'text-fg-muted hover:text-accent-red'
                      }`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              );
            })}
          </div>

          {!isPartyMode && (
            <div className="flex items-center gap-2">
              {localSheets.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !showZipExportSettings;
                    setShowZipExportSettings(next);
                    if (next) setShowZipImportSettings(false);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-code text-xs cursor-pointer ${
                    showZipExportSettings
                      ? 'border-accent-purple bg-accent-purple/15 text-accent-purple font-bold'
                      : 'border-border-subtle bg-bg-tertiary text-fg-primary hover:border-accent-purple'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>{t('viewer_export_zip')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const next = !showZipImportSettings;
                  setShowZipImportSettings(next);
                  if (next) setShowZipExportSettings(false);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-code text-xs cursor-pointer ${
                  showZipImportSettings
                    ? 'border-accent-cyan bg-accent-cyan/15 text-accent-cyan font-bold'
                    : 'border-border-subtle bg-bg-tertiary text-fg-primary hover:border-accent-cyan'
                }`}
              >
                <FolderUp className="w-3.5 h-3.5" />
                <span>{t('viewer_import_zip')}</span>
              </button>
            </div>
          )}
        </div>

        {!isPartyMode && showZipExportSettings && localSheets.length > 0 && (
          <div className="p-3 rounded border border-accent-purple/40 bg-bg-primary flex flex-wrap items-center justify-between gap-3 font-code text-xs">
            <div className="space-y-1">
              <div className="font-bold text-accent-purple">
                {t('viewer_zip_export_settings_title')}
              </div>
              <label className="inline-flex items-center gap-2 text-fg-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={zipTagsAsFolders}
                  onChange={(e) => setZipTagsAsFolders(e.target.checked)}
                  className="accent-accent-purple cursor-pointer"
                />
                <span>{t('viewer_zip_tags_as_folders')}</span>
              </label>
            </div>

            <button
              type="button"
              onClick={handleExportAllZip}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-accent-purple text-bg-primary font-bold hover:opacity-90 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{t('viewer_zip_export_confirm')}</span>
            </button>
          </div>
        )}

        {!isPartyMode && showZipImportSettings && (
          <div className="p-3 rounded border border-accent-cyan/40 bg-bg-primary flex flex-wrap items-center justify-between gap-3 font-code text-xs">
            <div className="space-y-1">
              <div className="font-bold text-accent-cyan">
                {t('viewer_zip_import_settings_title')}
              </div>
              <label className="inline-flex items-center gap-2 text-fg-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={zipFolderAsTag}
                  onChange={(e) => setZipFolderAsTag(e.target.checked)}
                  className="accent-accent-cyan cursor-pointer"
                />
                <span>{t('viewer_zip_folder_as_tag')}</span>
              </label>
            </div>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-accent-cyan text-bg-primary font-bold hover:opacity-90 cursor-pointer">
              <FolderUp className="w-3.5 h-3.5" />
              <span>{t('viewer_zip_import_confirm')}</span>
              <input
                type="file"
                accept=".zip,application/zip,application/x-zip-compressed"
                onChange={(e) => void handleImportAllZip(e)}
                className="hidden"
              />
            </label>
          </div>
        )}

        {localSheets.length > 0 && (
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={songSearchQuery}
              onChange={(e) => setSongSearchQuery(e.target.value)}
              placeholder={t('viewer_search_songs')}
              className="w-full pl-9 pr-8 py-2 rounded border border-border-subtle bg-bg-primary font-code text-xs text-fg-primary outline-none focus:border-accent-cyan"
            />
            {songSearchQuery && (
              <button
                type="button"
                onClick={() => setSongSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-muted hover:text-accent-red cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {visibleMySongs.length === 0 ? (
          <p className="font-code text-xs text-fg-muted py-2">
            {locale === 'ru'
              ? 'Сохранённых песен пока нет. Нажмите «Создать песню» или откройте файл с диска.'
              : 'No saved songs yet. Click "Create Song" or open a local file.'}
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {visibleMySongs.map((sh) => {
              const isSelected = currentId === sh.id;
              const deleteSecondsLeft = pendingDeletes[sh.id];
              const isPendingDelete = deleteSecondsLeft !== undefined;
              const isCollapsing = collapsingIds[sh.id] === true;

              return (
                <div
                  key={sh.id}
                  className={`w-full overflow-hidden transition-all duration-300 ${
                    isCollapsing ? 'max-h-0 opacity-0 my-0 py-0' : 'max-h-14 opacity-100'
                  }`}
                >
                  <div
                    className={`w-full flex items-center justify-between px-3 py-2 rounded border font-code text-xs transition-colors ${
                      isPendingDelete
                        ? 'border-border-subtle/50 bg-bg-primary/40 text-fg-muted opacity-65'
                        : isSelected
                          ? 'border-accent-purple bg-bg-tertiary text-fg-primary font-semibold'
                          : 'border-border-subtle bg-bg-primary text-fg-secondary hover:border-border-strong'
                    }`}
                  >
                    {isPendingDelete ? (
                      <div className="w-full flex items-center justify-between gap-2">
                        <span>{t('viewer_song_deleted')}</span>
                        <button
                          type="button"
                          onClick={() => cancelDeleteSheet(sh.id)}
                          className="text-accent-red/80 hover:text-accent-red font-semibold hover:underline cursor-pointer"
                        >
                          {t('viewer_undo_delete')} ({deleteSecondsLeft})
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleStarSheet(sh.id)}
                          title="В избранное"
                          className={`mr-2.5 cursor-pointer ${
                            sh.isStarred
                              ? 'text-accent-yellow'
                              : 'text-fg-muted hover:text-accent-yellow'
                          }`}
                        >
                          <Star
                            className="w-3.5 h-3.5"
                            fill={sh.isStarred ? 'currentColor' : 'none'}
                          />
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
                            setSongCustomVoicings(sh.customVoicings ?? {});
                            setSongPlayMode(sh.playMode ?? 'strum');
                            setSongPatternId(sh.strumPatternId ?? 'island');
                            setSongPickPatternId(sh.pickPatternId ?? 'pick-forward');
                          }}
                          className="truncate text-left flex-1 cursor-pointer"
                        >
                          {sh.title}
                        </button>

                        {!isPartyMode && (
                          <button
                            type="button"
                            onClick={() => scheduleDeleteSheet(sh.id)}
                            title="Удалить"
                            className="text-fg-muted hover:text-accent-red ml-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {!songSearchQuery.trim() && !showAllSongs && filteredMySongs.length > 15 && (
              <button
                type="button"
                onClick={() => setShowAllSongs(true)}
                className="w-full py-2 mt-1 rounded border border-border-subtle bg-bg-tertiary font-code text-xs font-semibold text-accent-cyan hover:border-accent-cyan cursor-pointer"
              >
                {t('viewer_show_all_songs')} ({filteredMySongs.length})
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
