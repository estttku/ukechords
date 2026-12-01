import { Search, X } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import type { ModuleTab } from '../types/music';

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  action: () => void;
}

const QUICK_CHORDS = Array.of(
  'C',
  'Cm',
  'C7',
  'Cmaj7',
  'D',
  'Dm',
  'D7',
  'E',
  'Em',
  'E7',
  'F',
  'Fm',
  'Fmaj7',
  'G',
  'Gm',
  'G7',
  'A',
  'Am',
  'A7',
  'Am7',
  'Bb',
  'Bdim',
  'Bm7b5',
);

/**
 * Отображает командную палитру в стиле IDE (Ctrl+K / Cmd+K) для мгновенной навигации и поиска аккордов.
 */
export function CommandPaletteModal(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setSelectedChord = useAppStore((s) => s.setSelectedChord);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const setLocale = useAppStore((s) => s.setLocale);
  const { t } = createTranslator(locale);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.altKey && e.code === 'KeyK') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const commands = useMemo<CommandItem[]>(() => {
    const tabs: Array<{ id: ModuleTab; label: string }> = Array.of(
      { id: 'dashboard', label: t('nav_dashboard') },
      { id: 'analyzer', label: t('nav_analyzer') },
      { id: 'chords', label: t('nav_chords') },
      { id: 'namer', label: t('nav_namer') },
      { id: 'scales', label: t('nav_scales') },
      { id: 'keys', label: t('nav_keys') },
      { id: 'tuner', label: t('nav_tuner') },
      { id: 'jam', label: t('nav_jam') },
      { id: 'viewer', label: t('nav_viewer') },
      { id: 'trainer', label: t('nav_trainer') },
    );

    const navCommands: CommandItem[] = tabs.map((tab) => ({
      id: `nav-${tab.id}`,
      label: tab.label,
      hint: 'Module',
      action: () => setActiveTab(tab.id),
    }));

    const chordCommands: CommandItem[] = QUICK_CHORDS.map((sym) => ({
      id: `chord-${sym}`,
      label: `${t('nav_chords')}: ${sym}`,
      hint: 'Chord',
      action: () => {
        const match = sym.match(/^([A-G][#b]?)(.*)$/);
        const root = match?.at(1) ?? 'C';
        const suffix = match?.at(2) || 'maj';
        setSelectedChord(root, suffix);
        setActiveTab('chords');
      },
    }));

    const systemCommands: CommandItem[] = Array.of(
      {
        id: 'sys-theme',
        label: theme === 'dark' ? t('setting_theme_light') : t('setting_theme_dark'),
        hint: 'Theme',
        action: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
      },
      {
        id: 'sys-lang',
        label: `${t('setting_lang')}: ${locale === 'ru' ? 'English' : 'Русский'}`,
        hint: 'Locale',
        action: () => setLocale(locale === 'ru' ? 'en' : 'ru'),
      },
    );

    return Array.of(...navCommands, ...systemCommands, ...chordCommands);
  }, [t, setActiveTab, setSelectedChord, theme, setTheme, locale, setLocale]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 14);
    return commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q),
    );
  }, [commands, query]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-16 p-4"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded border border-border-strong bg-bg-secondary shadow-2xl overflow-hidden font-code"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border-subtle bg-bg-primary">
          <Search className="w-4 h-4 text-accent-cyan shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('cmd_placeholder')}
            className="flex-1 bg-transparent text-xs text-fg-primary outline-none"
          />
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="text-fg-muted hover:text-accent-red cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="max-h-72 overflow-y-auto divide-y divide-border-subtle/50">
          {filtered.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  item.action();
                  setIsOpen(false);
                }}
                className="w-full px-4 py-2.5 flex items-center justify-between text-xs text-left hover:bg-bg-tertiary cursor-pointer"
              >
                <span className="text-fg-primary">{item.label}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-bg-primary text-accent-purple">
                  {item.hint}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
