import { Chord, Note } from '@tonaljs/tonal';
import { getChromaAtFret, getNoteMidiCached } from './fretboard-math';

export type VoicingBadgeKey =
  | 'no-root'
  | 'inversion'
  | 'no-fifth'
  | 'no-third'
  | 'no-seventh'
  | 'no-ninth'
  | 'no-eleventh'
  | 'no-thirteenth'
  | 'no-sixth'
  | 'no-second'
  | 'no-fourth';

export interface VoicingBadge {
  key: VoicingBadgeKey;
  tone: 'orange' | 'cyan' | 'purple' | 'pink' | 'teal' | 'yellow' | 'green';
  intervalCode: string;
}

/**
 * Приоритет ступеней в теории музыки при отображении пропущенных тонов после [нет осн.т., обращение, нет квинты]:
 * от нижних базовых тонов (3-я, 7-я) к верхним надстройкам (9-я, 11-я, 13-я) и задержаниям (6-я, 2-я, 4-я).
 */
const OMITTED_INTERVAL_PRIORITY: ReadonlyArray<{
  match: RegExp;
  key: VoicingBadgeKey;
  tone: VoicingBadge['tone'];
  order: number;
}> = Array.of(
  { match: /^3/, key: 'no-third', tone: 'pink', order: 1 },
  { match: /^7/, key: 'no-seventh', tone: 'pink', order: 2 },
  { match: /^9/, key: 'no-ninth', tone: 'teal', order: 3 },
  { match: /^11/, key: 'no-eleventh', tone: 'yellow', order: 4 },
  { match: /^13/, key: 'no-thirteenth', tone: 'orange', order: 5 },
  { match: /^6/, key: 'no-sixth', tone: 'purple', order: 6 },
  { match: /^2/, key: 'no-second', tone: 'teal', order: 7 },
  { match: /^4/, key: 'no-fourth', tone: 'yellow', order: 8 },
);

/**
 * Вычисляет бейджи пропуска тоники/ступеней и обращения в строгом порядке теории музыки:
 * 1) нет осн.т., 2) обращение, 3) нет квинты, 4) остальные пропущенные ступени.
 */
export function inspectVoicingBadges(
  chordSymbol: string,
  frets: readonly [number, number, number, number],
  tuningStrings: readonly [string, string, string, string],
): VoicingBadge[] {
  const baseSymbol = (chordSymbol.split('/').at(0) ?? chordSymbol)
    .replace(/m\((?:maj7|M7)\)/g, 'mMaj7')
    .replace(/\(([^)]+)\)/g, '$1');
  const parsed = Chord.get(baseSymbol);
  if (parsed.empty || !parsed.tonic) {
    return [];
  }

  const rootChroma = Note.chroma(parsed.tonic);
  if (rootChroma === undefined) {
    return [];
  }

  const presentChromas = new Set<number>();
  let lowestMidi = Number.POSITIVE_INFINITY;
  let lowestChroma: number | null = null;

  for (let i = 0; i < 4; i += 1) {
    const fret = frets[i] ?? -1;
    if (fret < 0) continue;

    const openNote = tuningStrings[i] ?? 'C4';
    const chroma = getChromaAtFret(openNote, fret);
    const midi = getNoteMidiCached(openNote) + fret;
    presentChromas.add(chroma);

    if (midi < lowestMidi) {
      lowestMidi = midi;
      lowestChroma = chroma;
    }
  }

  const badges: VoicingBadge[] = [];
  const hasRoot = presentChromas.has(rootChroma);

  // 1. Всегда первым идёт отсутствие основного тона
  if (!hasRoot) {
    badges.push({ key: 'no-root', tone: 'orange', intervalCode: '1P' });
  }

  // 2. Вторым идёт обращение (когда основной тон присутствует, но не является самой низкой нотой)
  if (lowestChroma !== null && hasRoot && lowestChroma !== rootChroma) {
    badges.push({ key: 'inversion', tone: 'cyan', intervalCode: 'inv' });
  }

  // 3. Третьим идёт отсутствие квинты (5P / 5d / 5A)
  const fifthIdx = parsed.intervals.findIndex((iv) => iv.startsWith('5'));
  const fifthNote = fifthIdx >= 0 ? parsed.notes.at(fifthIdx) : undefined;
  const fifthInterval = fifthIdx >= 0 ? (parsed.intervals.at(fifthIdx) ?? '5P') : '5P';
  const fifthChroma = fifthNote ? Note.chroma(fifthNote) : undefined;
  if (fifthChroma !== undefined && !presentChromas.has(fifthChroma)) {
    badges.push({ key: 'no-fifth', tone: 'purple', intervalCode: fifthInterval });
  }

  // 4. Далее идут остальные пропущенные интервалы в порядке теории музыки
  const extraOmitted: Array<{ badge: VoicingBadge; order: number }> = [];
  const seenExtraKeys = new Set<VoicingBadgeKey>();

  parsed.intervals.forEach((iv, idx) => {
    if (iv === '1P' || iv === '8P' || iv.startsWith('5')) return;
    const note = parsed.notes.at(idx);
    const ch = note ? Note.chroma(note) : undefined;
    if (ch === undefined || presentChromas.has(ch)) return;

    const rule = OMITTED_INTERVAL_PRIORITY.find((r) => r.match.test(iv));
    if (rule && !seenExtraKeys.has(rule.key)) {
      seenExtraKeys.add(rule.key);
      extraOmitted.push({
        badge: { key: rule.key, tone: rule.tone, intervalCode: iv },
        order: rule.order,
      });
    }
  });

  extraOmitted.sort((a, b) => a.order - b.order);
  for (const item of extraOmitted) {
    badges.push(item.badge);
  }

  return badges;
}
