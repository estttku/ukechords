import { Chord, Key, Note } from '@tonaljs/tonal';
import type { ReactNode } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import type { AnalyzedChordItem } from '../types/music';

interface KeyScaleDegreesBarProps {
  detectedKey: string;
  chords: readonly AnalyzedChordItem[];
}

const ROMAN_DEGREES = Array.of('I', 'II', 'III', 'IV', 'V', 'VI', 'VII');

/**
 * Возвращает гармоническую функцию ступени (0..6): T (I, III, VI), S (II, IV), D (V, VII).
 */
function getDegreeRole(degreeIndex: number): 'T' | 'S' | 'D' {
  if (degreeIndex === 0 || degreeIndex === 2 || degreeIndex === 5) return 'T';
  if (degreeIndex === 1 || degreeIndex === 3) return 'S';
  return 'D';
}

/**
 * Отображает 7 ступеней и нот гаммы текущей тональности с цветовой подсветкой по гармоническим ролям (T / S / D).
 */
export function KeyScaleDegreesBar({ detectedKey, chords }: KeyScaleDegreesBarProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  const parts = detectedKey.trim().split(/\s+/);
  const tonic = parts.at(0) ?? 'C';
  const isMinor = parts.at(1) === 'minor';

  const keyData = isMinor ? Key.minorKey(tonic).natural : Key.majorKey(tonic);
  const scaleNotes = keyData.scale;
  const diatonicChords = keyData.triads;

  const activeRootChromas = new Set<number>();
  let hasHarmonicDominantInMinor = false;

  for (const item of chords) {
    const base = item.normalizedSymbol.split('/').at(0) ?? item.normalizedSymbol;
    const parsed = Chord.get(base);
    if (parsed.tonic) {
      const ch = Note.chroma(parsed.tonic);
      if (ch !== undefined) {
        activeRootChromas.add(ch);
      }
    }
    if (isMinor && item.romanNumeral === 'V') {
      hasHarmonicDominantInMinor = true;
    }
  }

  return (
    <div className="p-3.5 rounded border border-border-subtle bg-bg-secondary space-y-2.5 font-code text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-fg-secondary">
          {t('analyzer_scale_bar_title')}:{' '}
          <strong className="text-accent-cyan">{detectedKey}</strong>
        </span>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-fg-muted">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-accent-orange inline-block" />
            <span>T</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-accent-cyan inline-block" />
            <span>S</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-accent-green inline-block" />
            <span>D</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {scaleNotes.map((noteName, idx) => {
          const chroma = Note.chroma(noteName);
          const isUsed = chroma !== undefined && activeRootChromas.has(chroma);
          const role = getDegreeRole(idx);

          const rawRoman = ROMAN_DEGREES.at(idx) ?? '';
          const isHarmonicFifthOverride = isMinor && idx === 4 && hasHarmonicDominantInMinor;
          const diatonicSym = isHarmonicFifthOverride
            ? noteName
            : (diatonicChords.at(idx) ?? noteName);
          const isMinorChord =
            diatonicSym.includes('m') &&
            !diatonicSym.includes('maj') &&
            !diatonicSym.includes('dim');
          const isDimChord = diatonicSym.includes('dim') || diatonicSym.includes('m7b5');
          const formattedRoman = isDimChord
            ? `${rawRoman.toLowerCase()}°`
            : isMinorChord
              ? rawRoman.toLowerCase()
              : rawRoman;

          const activeCardClasses =
            role === 'T'
              ? 'border-accent-orange bg-accent-orange/15 text-fg-primary shadow-sm'
              : role === 'S'
                ? 'border-accent-cyan bg-accent-cyan/15 text-fg-primary shadow-sm'
                : 'border-accent-green bg-accent-green/15 text-fg-primary shadow-sm';

          const activeRomanClass =
            role === 'T'
              ? 'text-accent-orange'
              : role === 'S'
                ? 'text-accent-cyan'
                : 'text-accent-green';

          const roleName =
            role === 'T'
              ? locale === 'ru'
                ? 'Тоника'
                : 'Tonic'
              : role === 'S'
                ? locale === 'ru'
                  ? 'Субдоминанта'
                  : 'Subdominant'
                : locale === 'ru'
                  ? 'Доминанта'
                  : 'Dominant';

          const cardTip =
            locale === 'ru'
              ? `${idx + 1}-я ступень (${formattedRoman} — ${roleName}): нота ${noteName}, диатонический аккорд ${diatonicSym}`
              : `Degree ${idx + 1} (${formattedRoman} — ${roleName}): note ${noteName}, diatonic chord ${diatonicSym}`;

          return (
            <div
              key={`${noteName}-${idx}`}
              data-tip={cardTip}
              className={`p-2 rounded border flex flex-col items-center justify-center gap-0.5 cursor-help transition-colors ${
                isUsed
                  ? activeCardClasses
                  : 'border-border-subtle bg-bg-primary text-fg-muted opacity-70'
              }`}
            >
              <span
                className={`text-[10px] font-bold ${isUsed ? activeRomanClass : 'text-fg-muted'}`}
              >
                {formattedRoman}
              </span>
              <span
                className={`text-sm font-bold ${isUsed ? 'text-fg-primary' : 'text-fg-secondary'}`}
              >
                {noteName}
              </span>
              <span className="text-[10px] text-fg-muted truncate max-w-full">{diatonicSym}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
