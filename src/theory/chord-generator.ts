import { Chord, Note } from '@tonaljs/tonal';
import type { ChordVoicing } from '../types/music';
import { getChromaAtFret } from './fretboard-math';

export type VoicingOmissionMode = 'standard' | 'omit-fifth' | 'rootless' | 'muted-only' | 'all';

export interface VoicingSearchOptions {
  omissionMode?: VoicingOmissionMode;
  allowMutedStrings?: boolean;
}

const voicingCache = new Map<string, ChordVoicing[]>();

/**
 * Оценивает эргономичность аппликатуры, определяет баррэ и назначает номера пальцев (1..4).
 */
function buildVoicingMetadata(
  frets: readonly [number, number, number, number],
  rootChroma: number,
  stringChromas: readonly [number, number, number, number],
): ChordVoicing {
  const pressedFrets = frets.filter((f) => f > 0);
  const minFret = pressedFrets.length > 0 ? Math.min(...pressedFrets) : 0;
  const maxFret = pressedFrets.length > 0 ? Math.max(...pressedFrets) : 0;
  const baseFret = maxFret <= 4 ? 1 : minFret;

  // Проверка возможности баррэ на минимальном зажатом ладу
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

  // Назначение пальцев (1 - указательный / баррэ, далее по возрастанию лада и струны)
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

  // Расчёт рейтинга удобства (чем выше балл, тем приоритетнее аппликатура)
  let score = 100;
  score -= maxFret * 4;
  score -= (maxFret - minFret) * 6;
  const openCount = frets.filter((f) => f === 0).length;
  const mutedCount = frets.filter((f) => f < 0).length;
  score += openCount * 5;
  // Заглушенные струны идут после полноценных 4-струнных аппликатур
  score -= mutedCount * 28;
  if (stringChromas.at(1) === rootChroma || stringChromas.at(0) === rootChroma) {
    score += 8;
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
  const bassNoteName = slashParts.at(1) ?? null;
  const bassChroma = bassNoteName ? Note.chroma(bassNoteName) : undefined;

  const parsed = Chord.get(baseSymbol);
  if (parsed.empty || parsed.notes.length === 0) {
    return [];
  }

  const targetChromas = new Set<number>();
  for (const n of parsed.notes) {
    const chroma = Note.chroma(n);
    if (chroma !== undefined) {
      targetChromas.add(chroma);
    }
  }
  if (bassChroma !== undefined) {
    targetChromas.add(bassChroma);
  }

  const rootChroma = parsed.tonic ? (Note.chroma(parsed.tonic) ?? 0) : 0;
  const fifthNote = parsed.notes.find((_, idx) => parsed.intervals.at(idx) === '5P');
  const optionalFifthChroma = fifthNote ? Note.chroma(fifthNote) : undefined;

  // Для каждой струны находим подходящие лады (0..maxFretLimit) и при необходимости глушение (-1)
  const candidateFretsPerString = tuningStrings.map((openNote) => {
    const validFrets: number[] = allowMutedStrings ? Array.of(-1) : [];
    for (let fret = 0; fret <= maxFretLimit; fret += 1) {
      const chroma = getChromaAtFret(openNote, fret);
      if (targetChromas.has(chroma)) {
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
          if (omissionMode === 'muted-only' && mutedCount === 0) {
            continue;
          }
          // Оставляем минимум 3 звучащие струны (или 2 для пауэр-аккорда)
          const minSounding = targetChromas.size <= 2 ? 2 : 3;
          if (4 - mutedCount < minSounding || mutedCount > 1) {
            continue;
          }

          const nonZero = combo.filter((f) => f > 0);
          if (nonZero.length > 0 && Math.max(...nonZero) - Math.min(...nonZero) > 3) {
            continue;
          }

          const c0 = f0 >= 0 ? getChromaAtFret(tuningStrings[0], f0) : -1;
          const c1 = f1 >= 0 ? getChromaAtFret(tuningStrings[1], f1) : -1;
          const c2 = f2 >= 0 ? getChromaAtFret(tuningStrings[2], f2) : -1;
          const c3 = f3 >= 0 ? getChromaAtFret(tuningStrings[3], f3) : -1;
          const presentChromas = new Set(Array.of(c0, c1, c2, c3).filter((c) => c >= 0));

          if (omissionMode === 'rootless') {
            // В режиме без тоники тоника должна отсутствовать, иначе форма дублирует стандартную
            if (presentChromas.has(rootChroma)) continue;
          } else if (omissionMode !== 'all' && !presentChromas.has(rootChroma)) {
            continue;
          }

          if (omissionMode === 'omit-fifth') {
            if (optionalFifthChroma === undefined || presentChromas.has(optionalFifthChroma)) {
              continue;
            }
          }

          if (bassChroma !== undefined && !presentChromas.has(bassChroma)) {
            continue;
          }

          if (presentChromas.size < Math.min(3, targetChromas.size)) {
            continue;
          }

          const isExtendedComplexChord = targetChromas.size >= 5;
          let allRequiredPresent = true;
          for (const reqChroma of targetChromas) {
            // Пропуск основного тона допустим только в аккордах из 4+ нот (септаккорды, секстаккорды, нонаккорды),
            // иначе у 3-звучного трезвучия остаются всего 2 ноты (интервал, а не аккорд)
            const canOmitRoot =
              targetChromas.size >= 4 &&
              (omissionMode === 'rootless' || omissionMode === 'all') &&
              reqChroma === rootChroma;
            const canOmitFifth =
              reqChroma === optionalFifthChroma &&
              (omissionMode === 'omit-fifth' || omissionMode === 'all' || targetChromas.size >= 4);
            const canOmitTensionInExtended =
              isExtendedComplexChord && presentChromas.size >= 3 && presentChromas.has(rootChroma);
            if (
              !presentChromas.has(reqChroma) &&
              !canOmitRoot &&
              !canOmitFifth &&
              !canOmitTensionInExtended
            ) {
              allRequiredPresent = false;
              break;
            }
          }

          if (allRequiredPresent) {
            const chromasTuple = Array.of(c0, c1, c2, c3) as unknown as readonly [
              number,
              number,
              number,
              number,
            ];
            results.push(buildVoicingMetadata(combo, rootChroma, chromasTuple));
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
