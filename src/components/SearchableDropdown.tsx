import { ChevronDown, Search, X } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

export interface DropdownOptionItem {
  value: string;
  label: string;
  secondaryLabel?: string;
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
        (opt.secondaryLabel?.includes(raw) ?? false),
    );
  }

  const q = raw.toLowerCase();
  return options.filter(
    (opt) =>
      opt.label.toLowerCase().includes(q) ||
      opt.value.toLowerCase().includes(q) ||
      (opt.secondaryLabel?.toLowerCase().includes(q) ?? false),
  );
}

/**
 * Ограничивает индекс выделенного пункта диапазоном [0..total - 1] без переноса по кругу.
 */
export function clampDropdownIndex(current: number, delta: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(total - 1, current + delta));
}

interface SearchableDropdownProps {
  options: readonly DropdownOptionItem[];
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  searchCaseMode?: DropdownSearchCaseMode;
  triggerClassName?: string;
  menuWidthClassName?: string;
  maxHeightClassName?: string;
  triggerTooltip?: string;
}

/**
 * Кастомный выпадающий список с полем поиска, подсказками и безопасной навигацией стрелками с клавиатуры.
 */
export function SearchableDropdown({
  options,
  value,
  onChange,
  placeholder = '',
  searchPlaceholder = 'Search...',
  searchCaseMode = 'insensitive',
  triggerClassName = 'w-full',
  menuWidthClassName = 'w-full',
  maxHeightClassName = 'max-h-56',
  triggerTooltip,
}: SearchableDropdownProps): ReactNode {
  const [isOpen, setIsOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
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

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      scrollReasonRef.current = 'none';
      ignoreMouseHoverRef.current = false;
      return;
    }

    const idx = filteredOptions.findIndex((opt) => opt.value === value);
    scrollReasonRef.current = 'open';
    setActiveIndex(Math.max(idx, 0));

    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    const handleClose = (): void => setIsOpen(false);
    window.addEventListener('click', handleClose);
    return () => window.removeEventListener('click', handleClose);
  }, [isOpen]);

  useEffect(() => {
    scrollReasonRef.current = 'open';
    setActiveIndex(0);
  }, [query]);

  // Прокручиваем контейнер ТОЛЬКО при открытии или нажатии стрелок клавиатуры, но никогда при наведении мыши
  useEffect(() => {
    if (!isOpen || scrollReasonRef.current === 'none') return;
    const reason = scrollReasonRef.current;
    scrollReasonRef.current = 'none';

    const container = listScrollRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(`[data-opt-idx="${activeIndex}"]`);
    if (!activeEl) return;

    if (reason === 'open') {
      const targetTop = activeEl.offsetTop - container.clientHeight / 2 + activeEl.offsetHeight / 2;
      container.scrollTop = Math.max(0, targetTop);
      return;
    }

    const cRect = container.getBoundingClientRect();
    const eRect = activeEl.getBoundingClientRect();

    if (eRect.top < cRect.top) {
      container.scrollTop -= cRect.top - eRect.top;
    } else if (eRect.bottom > cRect.bottom) {
      container.scrollTop += eRect.bottom - cRect.bottom;
    }
  }, [activeIndex, isOpen]);

  const handleOpenToggle = (): void => {
    if (!isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpwards(spaceBelow < 320 && rect.top > 320);
    }
    setIsOpen((prev) => !prev);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleOpenToggle();
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        ignoreMouseHoverRef.current = true;
        scrollReasonRef.current = 'keyboard';
        setActiveIndex((prev) => clampDropdownIndex(prev, 1, filteredOptions.length));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        ignoreMouseHoverRef.current = true;
        scrollReasonRef.current = 'keyboard';
        setActiveIndex((prev) => clampDropdownIndex(prev, -1, filteredOptions.length));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = filteredOptions.at(activeIndex);
      if (chosen) {
        onChange(chosen.value);
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }
  };

  const currentHighlighted = filteredOptions.at(activeIndex);
  const effectiveTip = currentHighlighted?.tooltip ?? null;

  return (
    <div
      data-tip={!isOpen ? triggerTooltip : undefined}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={handleKeyDown}
      className={`relative inline-flex ${triggerClassName}`}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={handleOpenToggle}
        className="w-full px-3 py-1.5 rounded border border-border-subtle bg-bg-primary text-fg-primary hover:border-accent-cyan flex items-center justify-between gap-2 cursor-pointer text-left"
      >
        <span className="truncate font-bold text-accent-cyan">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
      </button>

      {isOpen && (
        <div
          onMouseMove={() => {
            ignoreMouseHoverRef.current = false;
          }}
          className={`absolute left-0 z-50 ${menuWidthClassName} ${
            openUpwards ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
        >
          {effectiveTip && (
            <div
              className={`pointer-events-none absolute left-0 right-0 px-3 py-2 rounded border border-border-strong bg-bg-tertiary shadow-2xl text-[11px] text-fg-primary leading-snug ${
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
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-xs text-fg-primary outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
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
