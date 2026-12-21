import {
  Activity,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Disc,
  FileText,
  FlipHorizontal2,
  GitBranch,
  GraduationCap,
  Keyboard,
  LayoutDashboard,
  Moon,
  Music,
  RotateCcw,
  Scale,
  Settings,
  Sun,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { APP_VERSION } from '../assets/changelog';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import type { ModuleTab, TuningId } from '../types/music';
import { resolveTuningStrings } from '../utils/preset-toml';
import { CustomTuningManagerBar } from './CustomTuningManagerBar';
import { LicenseModal } from './LicenseModal';
import { ShortcutsModal } from './ShortcutsModal';

/**
 * Отображает сквозную панель навигации, выбор строя (включая пользовательские) и глобальные настройки.
 */
export function Header(): ReactNode {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const locale = useAppStore((s) => s.locale);
  const setLocale = useAppStore((s) => s.setLocale);
  const tuningId = useAppStore((s) => s.tuningId);
  const setTuningId = useAppStore((s) => s.setTuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const customTunings = useAppStore((s) => s.customTunings);
  const editingTuningId = useAppStore((s) => s.editingCustomTuningId);
  const setEditingTuningId = useAppStore((s) => s.setEditingCustomTuningId);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const setLeftHanded = useAppStore((s) => s.setLeftHanded);
  const uiFontScale = useAppStore((s) => s.uiFontScale);
  const setUiFontScale = useAppStore((s) => s.setUiFontScale);
  const dismissedTipOfTheDay = useAppStore((s) => s.dismissedTipOfTheDay);
  const setDismissedTipOfTheDay = useAppStore((s) => s.setDismissedTipOfTheDay);

  const activeStrings = useMemo(
    () => resolveTuningStrings(tuningId, customStrings, customTunings),
    [tuningId, customStrings, customTunings],
  );

  const [licenseOpen, setLicenseOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isAddingTuning, setIsAddingTuning] = useState(false);
  const [previousTuningId, setPreviousTuningId] = useState<TuningId>('high-g');
  const [draftFontScale, setDraftFontScale] = useState(uiFontScale);
  const { t } = createTranslator(locale);

  useEffect(() => {
    setDraftFontScale(uiFontScale);
  }, [uiFontScale]);

  const navItems: Array<{ id: ModuleTab; label: string; icon: ReactNode }> = Array.of(
    {
      id: 'dashboard',
      label: t('nav_dashboard'),
      icon: <LayoutDashboard className="w-3.5 h-3.5" />,
    },
    { id: 'analyzer', label: t('nav_analyzer'), icon: <GitBranch className="w-3.5 h-3.5" /> },
    { id: 'chords', label: t('nav_chords'), icon: <Music className="w-3.5 h-3.5" /> },
    { id: 'namer', label: t('nav_namer'), icon: <Compass className="w-3.5 h-3.5" /> },
    { id: 'scales', label: t('nav_scales'), icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'keys', label: t('nav_keys'), icon: <Disc className="w-3.5 h-3.5" /> },
    { id: 'tuner', label: t('nav_tuner'), icon: <Activity className="w-3.5 h-3.5" /> },
    { id: 'jam', label: t('nav_jam'), icon: <Music className="w-3.5 h-3.5" /> },
    { id: 'viewer', label: t('nav_viewer'), icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'trainer', label: t('nav_trainer'), icon: <GraduationCap className="w-3.5 h-3.5" /> },
  );

  const activeCustomTuningId = tuningId.startsWith('custom:') ? tuningId.slice(7) : null;
  const gearTargetId = activeCustomTuningId ?? editingTuningId;
  const editingTuning = editingTuningId
    ? (customTunings.find((ct) => ct.id === editingTuningId) ?? null)
    : null;

  return (
    <>
      <header className="no-print border-b border-border-subtle bg-bg-secondary sticky top-0 z-30">
        {/* Верхняя панель статуса и глобальных переключателей */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-12 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              title={t('nav_dashboard')}
              className="flex items-center text-left cursor-pointer group"
            >
              <span className="font-code text-xs px-1.5 py-0.5 rounded bg-accent-purple/15 text-accent-purple border border-accent-purple/30 font-semibold">
                &lt;UkeChords/&gt;
              </span>
            </button>
            <span className="hidden lg:inline text-xs text-fg-muted font-code select-text">
              v{APP_VERSION}
            </span>
          </div>

          {/* Глобальные контролы: Строй, Левша, Клавиши, Настройки, Лицензия, Тема, Язык */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
            <div className="flex items-center gap-1 bg-bg-tertiary border border-border-subtle rounded px-2 py-1">
              <span className="hidden sm:inline text-[11px] font-code text-fg-muted">
                {t('setting_tuning')}:
              </span>
              <select
                aria-label={t('setting_tuning')}
                title={t('setting_tuning')}
                value={
                  isAddingTuning
                    ? '__add_new__'
                    : editingTuning
                      ? `custom:${editingTuning.id}`
                      : tuningId
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__add_new__') {
                    setEditingTuningId(null);
                    setPreviousTuningId(tuningId);
                    setIsAddingTuning(true);
                  } else {
                    setIsAddingTuning(false);
                    setEditingTuningId(null);
                    setTuningId(val as TuningId);
                  }
                }}
                className="bg-bg-tertiary font-code text-xs text-accent-cyan pr-1.5 outline-none cursor-pointer"
              >
                <option value="high-g" className="bg-bg-secondary text-fg-primary">
                  {t('tuning_high_g')}
                </option>
                <option value="low-g" className="bg-bg-secondary text-fg-primary">
                  {t('tuning_low_g')}
                </option>
                <option value="baritone" className="bg-bg-secondary text-fg-primary">
                  {t('tuning_baritone')}
                </option>
                <option value="d-tuning" className="bg-bg-secondary text-fg-primary">
                  {t('tuning_d_tuning')}
                </option>
                {customTunings.map((ct) => {
                  const notesStr = ct.strings.join('-');
                  const displayLabel = ct.name === notesStr ? notesStr : `${ct.name} (${notesStr})`;
                  return (
                    <option
                      key={ct.id}
                      value={`custom:${ct.id}`}
                      className="bg-bg-secondary text-accent-green"
                    >
                      ★ {displayLabel}
                    </option>
                  );
                })}
                <option
                  value="__add_new__"
                  className="bg-bg-secondary text-accent-orange font-bold"
                >
                  {t('tuning_custom')}
                </option>
              </select>

              {gearTargetId && (
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingTuning(false);
                    if (editingTuningId === gearTargetId) {
                      setTuningId(previousTuningId);
                      setEditingTuningId(null);
                    } else {
                      setPreviousTuningId(tuningId);
                      setEditingTuningId(gearTargetId);
                    }
                  }}
                  title={t('custom_tuning_edit_title')}
                  className={`p-0.5 cursor-pointer ${
                    editingTuningId === gearTargetId
                      ? 'text-accent-cyan'
                      : 'text-fg-muted hover:text-accent-cyan'
                  }`}
                >
                  <Settings className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLeftHanded(!leftHanded)}
              title={t('setting_left_handed')}
              className={`flex items-center gap-1 px-2 py-1 rounded border text-xs font-code cursor-pointer ${
                leftHanded
                  ? 'bg-accent-orange/15 border-accent-orange text-accent-orange'
                  : 'bg-bg-tertiary border-border-subtle text-fg-secondary hover:border-border-strong'
              }`}
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('setting_left_handed')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              title={t('shortcuts_title')}
              className="flex items-center gap-1 px-2 py-1 rounded border border-border-subtle bg-bg-tertiary text-fg-secondary hover:text-accent-cyan hover:border-border-strong font-code text-xs cursor-pointer"
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t('setting_shortcuts')}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(!settingsOpen)}
              title={t('setting_ui_settings')}
              className={`flex items-center gap-1 px-2 py-1 rounded border font-code text-xs cursor-pointer ${
                settingsOpen
                  ? 'border-accent-cyan bg-accent-cyan/15 text-accent-cyan'
                  : 'border-border-subtle bg-bg-tertiary text-fg-secondary hover:text-accent-cyan hover:border-border-strong'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t('setting_ui_settings')}</span>
            </button>

            <button
              type="button"
              onClick={() => setLicenseOpen(true)}
              title={t('license_title')}
              className="flex items-center gap-1 px-2 py-1 rounded border border-border-subtle bg-bg-tertiary text-fg-secondary hover:text-accent-purple hover:border-border-strong font-code text-xs cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t('setting_license')}</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title={theme === 'dark' ? t('setting_theme_light') : t('setting_theme_dark')}
              className="p-1.5 rounded border border-border-subtle bg-bg-tertiary text-fg-secondary hover:text-accent-yellow hover:border-border-strong cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLocale(locale === 'ru' ? 'en' : 'ru')}
              title={t('setting_lang')}
              className="px-2 py-1 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-accent-green hover:border-border-strong cursor-pointer uppercase"
            >
              {locale}
            </button>
          </div>
        </div>

        <CustomTuningManagerBar
          isCreating={isAddingTuning}
          editingTuning={editingTuning}
          initialStrings={activeStrings}
          previousTuningId={previousTuningId}
          onCloseCreate={() => {
            setIsAddingTuning(false);
            setEditingTuningId(null);
          }}
        />

        {settingsOpen && (
          <div className="border-t border-border-subtle/70 bg-bg-primary/90">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 font-code text-xs">
              <label className="inline-flex items-center gap-1.5 text-fg-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={!dismissedTipOfTheDay}
                  onChange={(e) => setDismissedTipOfTheDay(!e.target.checked)}
                  className="accent-accent-orange cursor-pointer"
                />
                <span>{t('setting_show_daily_tip')}</span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-fg-secondary">{t('setting_ui_font_scale')}:</span>

                <button
                  type="button"
                  onClick={() => setUiFontScale(uiFontScale - 5)}
                  disabled={uiFontScale <= 85}
                  title="-5%"
                  className="p-1 rounded border border-border-subtle bg-bg-tertiary text-fg-primary hover:border-accent-cyan cursor-pointer disabled:opacity-35"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <input
                  type="range"
                  min={85}
                  max={125}
                  step={5}
                  value={draftFontScale}
                  onChange={(e) => setDraftFontScale(Number(e.target.value))}
                  onPointerUp={() => setUiFontScale(draftFontScale)}
                  onKeyUp={() => setUiFontScale(draftFontScale)}
                  className="w-28 accent-accent-cyan cursor-pointer"
                />

                <button
                  type="button"
                  onClick={() => setUiFontScale(uiFontScale + 5)}
                  disabled={uiFontScale >= 125}
                  title="+5%"
                  className="p-1 rounded border border-border-subtle bg-bg-tertiary text-fg-primary hover:border-accent-cyan cursor-pointer disabled:opacity-35"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <span className="text-accent-cyan font-bold w-10 text-center">
                  {draftFontScale}%
                </span>

                {uiFontScale !== 100 && (
                  <button
                    type="button"
                    onClick={() => setUiFontScale(100)}
                    title="100%"
                    className="p-1 rounded border border-border-subtle bg-bg-tertiary text-fg-muted hover:text-accent-orange cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Панель вкладок модулей в стиле открытых табов IDE */}
        <nav className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center gap-1 overflow-x-auto border-t border-border-subtle/60">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-code whitespace-nowrap border-b-2 cursor-pointer outline-none focus:outline-none ${
                  isActive
                    ? 'border-accent-purple text-fg-primary bg-bg-primary/60 font-semibold'
                    : 'border-transparent text-fg-muted hover:text-fg-primary hover:bg-bg-tertiary/40'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <LicenseModal isOpen={licenseOpen} onClose={() => setLicenseOpen(false)} />
      <ShortcutsModal isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </>
  );
}
