import { ChevronDown, Search, X } from 'lucide-react';
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

export interface DropdownOptionItem {
  value: string;
  label: string;
  secondaryLabel?: string;
  searchKeywords?: string;
  tooltip?: string;
}

export type DropdownSearchCaseMode = 'insensitive' | 'strict-single-letter';

/**
 * Фильтрует элементы выпадающего списка с учётом режима регистра (для аккордов различает M и m).
 */
export function filterDropdownOptions(
  options: readonly DropdownOptionItem[],
  rawQuery: string,
  caseMode: DropdownSearchCaseMode = 'insensitive',
): readonly DropdownOptionItem[] {
  const raw = rawQuery.trim();
  if (!raw) return options;

  if (caseMode === 'strict-single-letter' && raw === 'm') {
    return options.filter((opt) => /^m(?!aj)/.test(opt.value) || /^m(?!aj)/.test(opt.label));
  }

  if (caseMode === 'strict-single-letter' && raw === 'M') {
    return options.filter(
      (opt) => opt.value === 'maj' || opt.label.startsWith('M') || opt.value.startsWith('M'),
    );
  }

  const hasUpperCase = caseMode === 'strict-single-letter' && /[A-ZА-ЯЁ]/.test(raw);
  if (hasUpperCase) {
    return options.filter(
      (opt) =>
        opt.label.includes(raw) ||
        opt.value.includes(raw) ||
        (opt.secondaryLabel?.includes(raw) ?? false) ||
        (opt.searchKeywords?.includes(raw) ?? false),
    );
  }

  const q = raw.toLowerCase();
  return options.filter(
    (opt) =>
      opt.label.toLowerCase().includes(q) ||
      opt.value.toLowerCase().includes(q) ||
      (opt.secondaryLabel?.toLowerCase().includes(q) ?? false) ||
      (opt.searchKeywords?.toLowerCase().includes(q) ?? false),
  );
}

/**
 * Ограничивает индекс выделенного пункта диапазоном [0..total - 1] без переноса по кругу.
 */
export function clampDropdownIndex(current: number, delta: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(total - 1, current + delta));
}

/**
 * Вычисляет позицию scrollTop контейнера списка так, чтобы выбранный элемент оказался строго по центру.
 */
export function computeCenteredDropdownScrollTop(params: {
  itemOffsetTop: number;
  itemHeight: number;
  containerHeight: number;
  scrollHeight: number;
}): number {
  const maxScroll = Math.max(0, params.scrollHeight - params.containerHeight);
  const rawCenter = params.itemOffsetTop - params.containerHeight / 2 + params.itemHeight / 2;
  return Math.max(0, Math.min(maxScroll, Math.round(rawCenter)));
}

interface SearchableDropdownProps {
  options: readonly DropdownOptionItem[];
  value: string;
  onChange: (nextValue: string) => void;
  onQueryChange?: (nextQuery: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  searchCaseMode?: DropdownSearchCaseMode;
  triggerClassName?: string;
  menuWidthClassName?: string;
  maxHeightClassName?: string;
  triggerTooltip?: string;
  autoWidth?: boolean;
}

/**
 * Кастомный выпадающий список: поддерживает переключение стрелками вверх/вниз при фокусе без раскрытия,
 * раскрытие по кнопке со стрелкой вниз, автоширину под содержимое и центрирование активного пункта при открытии.
 */
export function SearchableDropdown({
  options,
  value,
  onChange,
  onQueryChange,
  placeholder = '',
  searchPlaceholder = 'Search...',
  searchCaseMode = 'insensitive',
  triggerClassName = 'w-full',
  menuWidthClassName = 'w-full',
  maxHeightClassName = 'max-h-56',
  triggerTooltip,
  autoWidth = false,
}: SearchableDropdownProps): ReactNode {
  const [isOpen, setIsOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const [lockedMenuWidth, setLockedMenuWidth] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isKeyboardNav, setIsKeyboardNav] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);
  const focusBodyRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const scrollReasonRef = useRef<'none' | 'keyboard' | 'open'>('none');
  const ignoreMouseHoverRef = useRef<boolean>(false);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? options.at(0),
    [options, value],
  );

  const filteredOptions = useMemo(
    () => filterDropdownOptions(options, query, searchCaseMode),
    [options, query, searchCaseMode],
  );

  const centerItemInScrollList = (targetIdx: number): void => {
    const container = listScrollRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(`[data-opt-idx="${targetIdx}"]`);
    if (!activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const itemRect = activeEl.getBoundingClientRect();
    const hasLayoutMetrics = itemRect.height > 0 && containerRect.height > 0;
    const relativeTop = hasLayoutMetrics
      ? itemRect.top - containerRect.top + container.scrollTop
      : activeEl.offsetTop;
    const itemH = hasLayoutMetrics ? itemRect.height : activeEl.offsetHeight || 28;
    const containerH = container.clientHeight || Math.round(containerRect.height) || 224;
    const totalScrollH = container.scrollHeight || filteredOptions.length * itemH;

    container.scrollTop = computeCenteredDropdownScrollTop({
      itemOffsetTop: relativeTop,
      itemHeight: itemH,
      containerHeight: containerH,
      scrollHeight: totalScrollH,
    });
  };

  const updateQuery = (nextQuery: string): void => {
    setQuery(nextQuery);
    onQueryChange?.(nextQuery);
  };

  useLayoutEffect(() => {
    if (!isOpen) {
      updateQuery('');
      setLockedMenuWidth(null);
      setIsKeyboardNav(false);
      scrollReasonRef.current = 'none';
      ignoreMouseHoverRef.current = false;
      return;
    }

    const idx = Math.max(
      0,
      options.findIndex((opt) => opt.value === value),
    );
    setActiveIndex(idx);

    if (menuWrapRef.current && rootRef.current) {
      const rootRect = rootRef.current.getBoundingClientRect();
      const menuRect = menuWrapRef.current.getBoundingClientRect();
      if (menuRect.width > 0) {
        setLockedMenuWidth(Math.ceil(menuRect.width));
        if (rootRect.left + menuRect.width > window.innerWidth - 8) {
          setAlignRight(true);
        }
      }
    }

    centerItemInScrollList(idx);
    const rafId = requestAnimationFrame(() => centerItemInScrollList(idx));

    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    }, 10);

    const handleClose = (): void => setIsOpen(false);
    window.addEventListener('click', handleClose);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(focusTimer);
      window.removeEventListener('click', handleClose);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (query.trim().length > 0) {
      setActiveIndex(0);
      if (listScrollRef.current) {
        listScrollRef.current.scrollTop = 0;
      }
    }
  }, [query, isOpen]);

  // Прокручиваем список только при навигации стрелками с клавиатуры
  useEffect(() => {
    if (!isOpen || scrollReasonRef.current !== 'keyboard') return;
    scrollReasonRef.current = 'none';

    const container = listScrollRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(`[data-opt-idx="${activeIndex}"]`);
    if (!activeEl) return;

    const cRect = container.getBoundingClientRect();
    const eRect = activeEl.getBoundingClientRect();
    if (eRect.top < cRect.top) {
      container.scrollTop -= cRect.top - eRect.top;
    } else if (eRect.bottom > cRect.bottom) {
      container.scrollTop += eRect.bottom - cRect.bottom;
    }
  }, [activeIndex, isOpen]);

  const handleOpenToggle = (): void => {
    if (!isOpen && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpwards(spaceBelow < 320 && rect.top > 320);
      setAlignRight(autoWidth && rect.left > window.innerWidth * 0.45);
    }
    setIsOpen((prev) => !prev);
  };

  const stepClosedValue = (delta: -1 | 1): void => {
    if (options.length === 0) return;
    const currentIdx = Math.max(
      0,
      options.findIndex((opt) => opt.value === value),
    );
    const nextIdx = clampDropdownIndex(currentIdx, delta, options.length);
    const nextOpt = options.at(nextIdx);
    if (nextOpt && nextOpt.value !== value) {
      onChange(nextOpt.value);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    if (!isOpen) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        stepClosedValue(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        stepClosedValue(-1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleOpenToggle();
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      focusBodyRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        ignoreMouseHoverRef.current = true;
        setIsKeyboardNav(true);
        scrollReasonRef.current = 'keyboard';
        setActiveIndex((prev) => clampDropdownIndex(prev, 1, filteredOptions.length));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        ignoreMouseHoverRef.current = true;
        setIsKeyboardNav(true);
        scrollReasonRef.current = 'keyboard';
        setActiveIndex((prev) => clampDropdownIndex(prev, -1, filteredOptions.length));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = filteredOptions.at(activeIndex);
      if (chosen) {
        onChange(chosen.value);
        setIsOpen(false);
        focusBodyRef.current?.focus();
      }
    }
  };

  const currentHighlighted = filteredOptions.at(activeIndex);
  const effectiveTip = currentHighlighted?.tooltip ?? null;

  const resolvedTriggerWidth = triggerClassName;
  const resolvedMenuWidth = autoWidth
    ? 'min-w-full w-max max-w-[calc(100vw-16px)]'
    : menuWidthClassName;

  return (
    <div
      ref={rootRef}
      data-tip={!isOpen ? triggerTooltip : undefined}
      data-tip-anchor=""
      onClick={(e) => e.stopPropagation()}
      onKeyDown={handleKeyDown}
      className={`relative inline-flex items-stretch rounded border border-border-subtle bg-bg-primary text-fg-primary focus-within:border-accent-cyan focus-within:ring-1 focus-within:ring-accent-cyan ${resolvedTriggerWidth}`}
    >
      {/* Левая/основная область: выделяет список при клике для переключения стрелками ↑/↓ без раскрытия */}
      <button
        ref={focusBodyRef}
        type="button"
        onClick={() => focusBodyRef.current?.focus()}
        className="flex-1 min-w-0 px-3 py-1.5 text-left cursor-pointer outline-none"
      >
        <span className="block truncate font-bold text-accent-cyan">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
      </button>

      {/* Правая широкая кнопка со стрелкой вниз для раскрытия списка (удобно нажимать мышью и пальцем) */}
      <button
        type="button"
        onClick={handleOpenToggle}
        aria-label="Toggle dropdown"
        className="w-9 shrink-0 flex items-center justify-center border-l border-border-subtle/80 text-fg-muted hover:text-accent-cyan hover:bg-bg-tertiary/60 cursor-pointer outline-none"
      >
        <ChevronDown
          className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : 'rotate-0'}`}
        />
      </button>

      {isOpen && (
        <div
          ref={menuWrapRef}
          style={lockedMenuWidth !== null ? { width: `${lockedMenuWidth}px` } : undefined}
          onMouseMove={() => {
            ignoreMouseHoverRef.current = false;
            if (isKeyboardNav) {
              setIsKeyboardNav(false);
            }
          }}
          className={`absolute ${alignRight ? 'right-0' : 'left-0'} z-50 ${
            lockedMenuWidth === null ? resolvedMenuWidth : 'max-w-[calc(100vw-16px)]'
          } ${openUpwards ? 'bottom-full mb-1' : 'top-full mt-1'}`}
        >
          {effectiveTip && (
            <div
              className={`pointer-events-none absolute left-0 right-0 px-3 py-2 rounded border border-border-strong bg-bg-tertiary shadow-2xl text-[11px] text-fg-primary leading-snug whitespace-pre-line ${
                openUpwards ? 'top-full mt-1' : 'bottom-full mb-1'
              }`}
            >
              {effectiveTip}
            </div>
          )}
          <div className="rounded border border-border-strong bg-bg-secondary shadow-2xl overflow-hidden">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 border-b border-border-subtle bg-bg-primary">
              <Search className="w-3.5 h-3.5 text-fg-muted shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => updateQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-xs text-fg-primary outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => updateQuery('')}
                  className="text-fg-muted hover:text-accent-red cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div
              ref={listScrollRef}
              className={`relative ${maxHeightClassName} overflow-y-auto py-1`}
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-2 text-xs text-fg-muted">--</div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <button
                      key={opt.value}
                      data-opt-idx={idx}
                      type="button"
                      onMouseEnter={() => {
                        if (ignoreMouseHoverRef.current) return;
                        scrollReasonRef.current = 'none';
                        setActiveIndex(idx);
                      }}
                      onClick={() => {
                        onChange(opt.value);
                        setIsOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs cursor-pointer flex items-center justify-between gap-2 ${
                        isHighlighted
                          ? 'bg-bg-tertiary text-accent-cyan font-bold'
                          : isSelected
                            ? 'bg-bg-primary/60 text-accent-cyan font-semibold'
                            : isKeyboardNav
                              ? 'text-fg-primary'
                              : 'text-fg-primary hover:bg-bg-tertiary'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {opt.secondaryLabel && (
                        <span className="text-accent-green shrink-0">{opt.secondaryLabel}</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
