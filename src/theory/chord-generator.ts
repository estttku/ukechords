import { Chord, Note } from '@tonaljs/tonal';
import type { ChordVoicing } from '../types/music';
import { getChromaAtFret } from './fretboard-math';

export type VoicingOmissionMode = 'standard' | 'omit-fifth' | 'rootless' | 'muted-only' | 'all';

export interface VoicingSearchOptions {
  omissionMode?: VoicingOmissionMode;
  allowMutedStrings?: boolean;
}

interface ChordToneProfile {
  rootChroma: number;
  fifthChroma: number | undefined;
  essentialChromas: ReadonlySet<number>;
  allTargetChromas: ReadonlySet<number>;
  intervalByChroma: ReadonlyMap<number, string>;
}

const voicingCache = new Map<string, ChordVoicing[]>();

/**
 * Анализирует интервальный состав аккорда и выделяет обязательные характерные ступени.
 */
function buildChordToneProfile(
  parsed: ReturnType<typeof Chord.get>,
  bassChroma: number | undefined,
): ChordToneProfile {
  const rootChroma = parsed.tonic ? (Note.chroma(parsed.tonic) ?? 0) : 0;
  const allTargetChromas = new Set<number>();
  const essentialChromas = new Set<number>();
  const intervalByChroma = new Map<number, string>();
  let fifthChroma: number | undefined;

  parsed.notes.forEach((noteName, idx) => {
    const ch = Note.chroma(noteName);
    if (ch === undefined) return;
    const iv = parsed.intervals.at(idx) ?? '';

    allTargetChromas.add(ch);
    if (!intervalByChroma.has(ch)) {
      intervalByChroma.set(ch, iv);
    }

    if (iv === '5P') {
      fifthChroma = ch;
    }

    // Обязательные тоны: основной тон (1P), терция (3M/3m), альтерированная квинта (5d/5A),
    // септима (7m/7M), секста (6M/6m), задержания (2M/4P) и именная надстройка аккорда (9/11/13)
    const isSecondaryExtensionInBigChord =
      parsed.notes.length >= 6 &&
      ((iv.startsWith('9') && parsed.intervals.some((x) => /^(?:11|13)/.test(x))) ||
        (iv.startsWith('11') && parsed.intervals.some((x) => /^13/.test(x))));

    if (iv !== '5P' && !isSecondaryExtensionInBigChord) {
      essentialChromas.add(ch);
    }
  });

  if (bassChroma !== undefined) {
    allTargetChromas.add(bassChroma);
    essentialChromas.add(bassChroma);
  }

  return {
    rootChroma,
    fifthChroma,
    essentialChromas,
    allTargetChromas,
    intervalByChroma,
  };
}

/**
 * Оценивает эргономичность и музыкальную полноту аппликатуры, определяет баррэ и пальцы (1..4).
 */
function buildVoicingMetadata(
  frets: readonly [number, number, number, number],
  profile: ChordToneProfile,
  stringChromas: readonly [number, number, number, number],
): ChordVoicing {
  const pressedFrets = frets.filter((f) => f > 0);
  const minFret = pressedFrets.length > 0 ? Math.min(...pressedFrets) : 0;
  const maxFret = pressedFrets.length > 0 ? Math.max(...pressedFrets) : 0;
  const baseFret = maxFret <= 4 ? 1 : minFret;

  const atMinFretIndices: number[] = [];
  frets.forEach((f, idx) => {
    if (f === minFret && minFret > 0) {
      atMinFretIndices.push(idx);
    }
  });

  const hasOpenBelowBarre = frets.some((f) => f === 0);
  const isBarre = atMinFretIndices.length >= 2 && !hasOpenBelowBarre;
  const barreFret = isBarre ? minFret : null;
  const barreFromString = isBarre ? (atMinFretIndices.at(0) ?? null) : null;
  const barreToString = isBarre ? (atMinFretIndices.at(-1) ?? null) : null;

  const fingerList: number[] = Array.of(0, 0, 0, 0);
  let nextFinger = isBarre ? 2 : 1;

  const sortedPositions = frets
    .map((fret, stringIdx) => ({ fret, stringIdx }))
    .filter((item) => item.fret > 0)
    .sort((a, b) => (a.fret !== b.fret ? a.fret - b.fret : a.stringIdx - b.stringIdx));

  for (const pos of sortedPositions) {
    if (isBarre && pos.fret === minFret) {
      fingerList[pos.stringIdx] = 1;
    } else {
      fingerList[pos.stringIdx] = Math.min(4, nextFinger);
      nextFinger += 1;
    }
  }

  const presentChromas = new Set(stringChromas.filter((c) => c >= 0));
  const openCount = frets.filter((f) => f === 0).length;
  const mutedCount = frets.filter((f) => f < 0).length;

  let score = 100;
  score -= minFret * 5;
  score -= maxFret * 3;
  score -= (maxFret - minFret) * 4;
  score += openCount * 5;
  score -= mutedCount * 28;
  score += presentChromas.size * 7;

  // Штрафуем потерю характерных ступеней (терции, септимы и старших надстроек 9/11/13)
  for (const [ch, iv] of profile.intervalByChroma.entries()) {
    if (presentChromas.has(ch) || iv === '1P' || iv === '5P') continue;
    if (/^(?:9|11|13)/.test(iv)) score -= 24;
    else if (/^(?:3|7)/.test(iv)) score -= 20;
    else score -= 12;
  }

  if (stringChromas.at(1) === profile.rootChroma || stringChromas.at(0) === profile.rootChroma) {
    score += 4;
  }

  return {
    frets,
    fingers: fingerList as unknown as readonly [number, number, number, number],
    baseFret,
    barreFret,
    barreFromString,
    barreToString,
    score,
  };
}

/**
 * Генерирует и сортирует все играбельные аппликатуры аккорда для заданного строя укулеле.
 */
export function generateChordVoicings(
  chordSymbol: string,
  tuningStrings: readonly [string, string, string, string],
  maxFretLimit = 12,
  options: VoicingSearchOptions = {},
): ChordVoicing[] {
  const omissionMode: VoicingOmissionMode = options.omissionMode ?? 'standard';
  const allowMutedStrings =
    omissionMode === 'muted-only' ? true : (options.allowMutedStrings ?? false);
  const cacheKey = `${chordSymbol}|${tuningStrings.join('-')}|${maxFretLimit}|${omissionMode}|${allowMutedStrings ? 1 : 0}`;
  const cached = voicingCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const slashParts = chordSymbol.split('/');
  const rawBaseSymbol = slashParts.at(0) ?? chordSymbol;
  const baseSymbol = rawBaseSymbol
    .replace(/m\((?:maj7|M7)\)/g, 'mMaj7')
    .replace(/\((maj7|M7|add9|add4|add2|b9|#9|b5|#5|b13|#11)\)/g, '$1');
  if (slashParts.length > 2) {
    return [];
  }
  const bassNoteName = slashParts.at(1) ?? null;
  const bassChroma = bassNoteName !== null ? Note.chroma(bassNoteName) : undefined;
  if (bassNoteName !== null && bassChroma === undefined) {
    return [];
  }

  const parsed = Chord.get(baseSymbol);
  if (parsed.empty || parsed.notes.length === 0) {
    return [];
  }

  const profile = buildChordToneProfile(parsed, bassChroma);
  const { rootChroma, fifthChroma, essentialChromas, allTargetChromas } = profile;

  const candidateFretsPerString = tuningStrings.map((openNote) => {
    const validFrets: number[] = allowMutedStrings ? Array.of(-1) : [];
    for (let fret = 0; fret <= maxFretLimit; fret += 1) {
      if (allTargetChromas.has(getChromaAtFret(openNote, fret))) {
        validFrets.push(fret);
      }
    }
    return validFrets;
  });

  const s0 = candidateFretsPerString.at(0) ?? [];
  const s1 = candidateFretsPerString.at(1) ?? [];
  const s2 = candidateFretsPerString.at(2) ?? [];
  const s3 = candidateFretsPerString.at(3) ?? [];

  const results: ChordVoicing[] = [];

  for (const f0 of s0) {
    for (const f1 of s1) {
      for (const f2 of s2) {
        for (const f3 of s3) {
          const combo = Array.of(f0, f1, f2, f3) as unknown as readonly [
            number,
            number,
            number,
            number,
          ];
          const mutedCount = combo.filter((f) => f < 0).length;
          if (omissionMode === 'muted-only' && mutedCount === 0) continue;

          const soundingCount = 4 - mutedCount;
          const minSounding = allTargetChromas.size <= 2 ? 2 : 3;
          if (soundingCount < minSounding || mutedCount > 1) continue;

          const nonZero = combo.filter((f) => f > 0);
          const hasOpen = combo.some((f) => f === 0);
          if (nonZero.length > 0) {
            const maxPressed = Math.max(...nonZero);
            const minPressed = Math.min(...nonZero);
            if (maxPressed - minPressed > 3) continue;
            // С открытой струной не играем высокие позиции выше 5-го лада (исключаем формы вида 7-8-0-9)
            if (hasOpen && maxPressed > 5) continue;
          }

          const c0 = f0 >= 0 ? getChromaAtFret(tuningStrings.at(0) ?? 'G4', f0) : -1;
          const c1 = f1 >= 0 ? getChromaAtFret(tuningStrings.at(1) ?? 'C4', f1) : -1;
          const c2 = f2 >= 0 ? getChromaAtFret(tuningStrings.at(2) ?? 'E4', f2) : -1;
          const c3 = f3 >= 0 ? getChromaAtFret(tuningStrings.at(3) ?? 'A4', f3) : -1;
          const presentChromas = new Set(Array.of(c0, c1, c2, c3).filter((c) => c >= 0));

          // Не допускаем бесполезного дублирования нот на 4 струнах, если в аккорде >= 4 разных ступеней
          const minDistinctRequired = Math.min(soundingCount, allTargetChromas.size);
          if (presentChromas.size < minDistinctRequired) continue;

          if (omissionMode === 'rootless') {
            if (presentChromas.has(rootChroma)) continue;
          } else if (omissionMode !== 'all' && !presentChromas.has(rootChroma)) {
            continue;
          }

          if (
            omissionMode === 'omit-fifth' &&
            (fifthChroma === undefined || presentChromas.has(fifthChroma))
          ) {
            continue;
          }

          if (bassChroma !== undefined && !presentChromas.has(bassChroma)) continue;

          let isValidVoicing = true;
          for (const reqChroma of allTargetChromas) {
            if (presentChromas.has(reqChroma)) continue;

            const isRoot = reqChroma === rootChroma;
            const isFifth = reqChroma === fifthChroma;
            const isEssential = essentialChromas.has(reqChroma);

            const canOmitRoot =
              allTargetChromas.size >= 4 &&
              isRoot &&
              (omissionMode === 'rootless' || omissionMode === 'all');
            const canOmitFifth =
              isFifth &&
              (omissionMode === 'omit-fifth' ||
                omissionMode === 'all' ||
                allTargetChromas.size >= 4);
            const canOmitNonEssential =
              !isEssential && allTargetChromas.size >= 6 && presentChromas.has(rootChroma);
            const canOmitSecondaryInAllMode =
              omissionMode === 'all' &&
              allTargetChromas.size >= 5 &&
              !isRoot &&
              presentChromas.size >= 3;

            if (
              !canOmitRoot &&
              !canOmitFifth &&
              !canOmitNonEssential &&
              !canOmitSecondaryInAllMode
            ) {
              isValidVoicing = false;
              break;
            }
          }

          if (isValidVoicing) {
            const chromasTuple = Array.of(c0, c1, c2, c3) as unknown as readonly [
              number,
              number,
              number,
              number,
            ];
            results.push(buildVoicingMetadata(combo, profile, chromasTuple));
          }
        }
      }
    }
  }

  results.sort((a, b) => b.score - a.score);
  const limit = omissionMode === 'all' ? 36 : allowMutedStrings ? 24 : 12;
  const topVoicings = results.slice(0, limit);
  voicingCache.set(cacheKey, topVoicings);
  return topVoicings;
}
