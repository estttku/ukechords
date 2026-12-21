import { Printer } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import type { ChordVoicing, FavoriteChordItem, TuningId } from '../types/music';
import { resolveTuningStrings } from '../utils/preset-toml';
import { ChordDiagramSvg } from './ChordDiagramSvg';

interface FavoriteChordsSectionProps {
  leftHanded: boolean;
  onBeforePrint?: () => void;
}

/**
 * Определяет группу аккорда для сортировки избранного.
 */
function classifyFavoriteGroup(symbol: string): 'major' | 'minor' | 'seventh' | 'other' {
  if (symbol.includes('7')) return 'seventh';
  if (/^[A-G][#b]?m(?!aj)/.test(symbol)) return 'minor';
  if (/^[A-G][#b]?$/.test(symbol)) return 'major';
  return 'other';
}

/**
 * Отображает избранные аккорды по строям и категориям с поддержкой печати A4.
 */
export function FavoriteChordsSection({
  leftHanded,
  onBeforePrint,
}: FavoriteChordsSectionProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const customStrings = useAppStore((s) => s.customStrings);
  const customTunings = useAppStore((s) => s.customTunings);
  const favorites = useAppStore((s) => s.favorites);
  const { t } = createTranslator(locale);

  const favoritesByTuning = useMemo(() => {
    const baseOrder: TuningId[] = Array.of('high-g', 'low-g', 'baritone', 'd-tuning', 'custom');
    const customIds = customTunings.map((ct) => `custom:${ct.id}` as TuningId);
    const extraFavoriteTunings = Array.from(new Set(favorites.map((f) => f.tuningId))).filter(
      (id) => !baseOrder.includes(id) && !customIds.includes(id),
    );

    const tuningOrder: TuningId[] = Array.of(...baseOrder, ...customIds, ...extraFavoriteTunings);

    const resolveTuningTitle = (tId: TuningId): string => {
      if (tId === 'high-g') return t('tuning_high_g');
      if (tId === 'low-g') return t('tuning_low_g');
      if (tId === 'baritone') return t('tuning_baritone');
      if (tId === 'd-tuning') return t('tuning_d_tuning');
      if (tId.startsWith('custom:')) {
        const found = customTunings.find((ct) => `custom:${ct.id}` === tId);
        if (found) return `${found.name} (${found.strings.join('-')})`;
      }
      return `${t('tuning_custom')} (${customStrings.join('-')})`;
    };

    return tuningOrder
      .map((tId) => {
        const itemsInTuning = favorites.filter((f) => f.tuningId === tId);
        if (itemsInTuning.length === 0) return null;

        const subGroups: Array<{ title: string; items: FavoriteChordItem[] }> = Array.of(
          { title: t('chord_group_major'), items: [] },
          { title: t('chord_group_minor'), items: [] },
          { title: t('chord_group_seventh'), items: [] },
          { title: t('chord_group_other'), items: [] },
        );

        for (const fav of itemsInTuning) {
          const cat = classifyFavoriteGroup(fav.symbol);
          const idx = cat === 'major' ? 0 : cat === 'minor' ? 1 : cat === 'seventh' ? 2 : 3;
          subGroups.at(idx)?.items.push(fav);
        }

        const stringsForTuning = resolveTuningStrings(tId, customStrings, customTunings);

        return {
          tuningId: tId,
          tuningTitle: resolveTuningTitle(tId),
          stringsForTuning,
          groups: subGroups.filter((g) => g.items.length > 0),
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [favorites, customStrings, customTunings, t]);

  return (
    <section className="p-3 rounded border border-border-subtle bg-bg-secondary space-y-4 print-bw-clean">
      <div className="no-print flex items-center justify-between">
        <h3 className="font-code text-xs font-bold text-accent-pink">
          {t('chords_favorites_title')}
        </h3>
        {favorites.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onBeforePrint?.();
              window.setTimeout(() => window.print(), 0);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-border-subtle bg-bg-tertiary font-code text-xs text-fg-primary hover:border-accent-cyan cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('viewer_print')}</span>
          </button>
        )}
      </div>

      {favorites.length === 0 ? (
        <p className="no-print font-code text-xs text-fg-muted py-3">
          {t('chords_favorites_empty')}
        </p>
      ) : (
        <div className="space-y-4">
          {favoritesByTuning.map((tuningSection) => (
            <div key={tuningSection.tuningId} className="space-y-2.5">
              <div className="font-code text-xs font-bold text-accent-cyan border-b border-border-subtle pb-1">
                {tuningSection.tuningTitle}
              </div>

              {tuningSection.groups.map((group) => (
                <div key={`${tuningSection.tuningId}-${group.title}`} className="space-y-1.5">
                  <h4 className="font-code text-[11px] font-semibold text-fg-secondary">
                    {group.title}
                  </h4>
                  <div className="flex flex-wrap gap-1.5 print-grid-a4">
                    {group.items.map((fav) => {
                      const pressed = fav.frets.filter((f) => f > 0);
                      const maxF = pressed.length > 0 ? Math.max(...pressed) : 0;
                      const minF = pressed.length > 0 ? Math.min(...pressed) : 0;
                      const voicing: ChordVoicing = {
                        frets: fav.frets,
                        fingers: Array.of(0, 0, 0, 0) as unknown as readonly [
                          number,
                          number,
                          number,
                          number,
                        ],
                        baseFret: maxF <= 4 ? 1 : minF,
                        barreFret: null,
                        barreFromString: null,
                        barreToString: null,
                        score: 90,
                      };

                      return (
                        <ChordDiagramSvg
                          key={fav.id}
                          symbol={fav.symbol}
                          voicing={voicing}
                          tuningStrings={tuningSection.stringsForTuning}
                          overrideTuningId={fav.tuningId}
                          leftHanded={leftHanded}
                          ultraCompact
                          showLike
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
