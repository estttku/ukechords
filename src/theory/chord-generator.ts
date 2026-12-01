import { Chord, Note } from '@tonaljs/tonal';
import type { ChordVoicing } from '../types/music';
import { getChromaAtFret } from './fretboard-math';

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
  score += openCount * 5;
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
): ChordVoicing[] {
  const cacheKey = `${chordSymbol}|${tuningStrings.join('-')}|${maxFretLimit}`;
  const cached = voicingCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const slashParts = chordSymbol.split('/');
  const baseSymbol = slashParts.at(0) ?? chordSymbol;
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

  const rootChroma = parsed.tonic ? (Note.chroma(parsed.tonic) ?? 0) : 0;
  const fifthNote = parsed.notes.find((_, idx) => parsed.intervals.at(idx) === '5P');
  const optionalFifthChroma = fifthNote ? Note.chroma(fifthNote) : undefined;

  // Для каждой струны находим подходящие лады (0..maxFretLimit)
  const candidateFretsPerString = tuningStrings.map((openNote) => {
    const validFrets: number[] = [];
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
          const nonZero = combo.filter((f) => f > 0);
          if (nonZero.length > 0 && Math.max(...nonZero) - Math.min(...nonZero) > 3) {
            continue;
          }

          const c0 = getChromaAtFret(tuningStrings[0], f0);
          const c1 = getChromaAtFret(tuningStrings[1], f1);
          const c2 = getChromaAtFret(tuningStrings[2], f2);
          const c3 = getChromaAtFret(tuningStrings[3], f3);
          const presentChromas = new Set(Array.of(c0, c1, c2, c3));

          if (!presentChromas.has(rootChroma)) {
            continue;
          }
          if (bassChroma !== undefined && !presentChromas.has(bassChroma)) {
            continue;
          }

          // Проверяем наличие всех тонов аккорда (допускается пропуск чистой квинты для 4-звучий)
          let allRequiredPresent = true;
          for (const reqChroma of targetChromas) {
            if (!presentChromas.has(reqChroma) && reqChroma !== optionalFifthChroma) {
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
  const topVoicings = results.slice(0, 12);
  voicingCache.set(cacheKey, topVoicings);
  return topVoicings;
}
