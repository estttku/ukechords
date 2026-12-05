import { Chord, Note } from '@tonaljs/tonal';
import type { DetectedMidiNote } from './midi-encoder';

export interface DetectedBarChord {
  barIndex: number;
  timeSec: number;
  symbol: string;
}

/**
 * Список самых привычных и удобных открытых аккордов для укулеле и гитары.
 */
const COMMON_OPEN_CHORDS = new Set(
  Array.of(
    'C',
    'G',
    'Am',
    'F',
    'D',
    'Em',
    'A',
    'Dm',
    'E',
    'G7',
    'C7',
    'D7',
    'E7',
    'A7',
    'B7',
    'Cmaj7',
    'Fmaj7',
    'Am7',
    'Dm7',
    'Em7',
    'Bm',
    'F#m',
    'C#m',
  ),
);

/**
 * Очищает внутреннее обозначение Tonal (CM -> C) и убирает слэш-бас и технические пометки no5/no3.
 */
function normalizeChordName(raw: string): string {
  const base = raw.split('/').at(0) ?? raw;
  return base.replace(/^([A-G][#b]?)M$/, '$1').replace(/no[35]$/i, '');
}

/**
 * Транспонирует все MIDI-ноты на заданное число полутонов.
 */
export function transposeMidiNotes(
  notes: readonly DetectedMidiNote[],
  semitones: number,
): DetectedMidiNote[] {
  if (semitones === 0) {
    return notes.map((n) => ({ ...n }));
  }
  return notes.map((n) => ({
    ...n,
    pitchMidi: Math.max(0, Math.min(127, n.pitchMidi + semitones)),
  }));
}

/**
 * Находит аккорды только в тех местах, где одновременно атакуют 3 и более нот (без ложных срабатываний на переборе).
 */
export function detectChordsInBars(
  notes: readonly DetectedMidiNote[],
  bpm: number,
  beatsPerBar = 4,
): { barChords: DetectedBarChord[]; uniqueChords: string[] } {
  if (notes.length < 3) {
    return { barChords: [], uniqueChords: [] };
  }

  const safeBpm = Math.max(40, Math.min(240, bpm || 120));
  const barDurationSec = (60 / safeBpm) * beatsPerBar;
  const sorted = [...notes].sort((a, b) => a.startTimeSec - b.startTimeSec);

  // Группируем строго одновременные атаки в кластеры (окно 45 мс)
  const chordClusters: DetectedMidiNote[][] = [];
  for (const n of sorted) {
    const last = chordClusters.at(-1);
    const anchor = last?.at(0);
    if (last && anchor && n.startTimeSec - anchor.startTimeSec <= 0.045) {
      last.push(n);
    } else {
      chordClusters.push(Array.of(n));
    }
  }

  const barChords: DetectedBarChord[] = [];
  const uniqueChords: string[] = [];
  const seenUnique = new Set<string>();

  for (const cluster of chordClusters) {
    // Требуем минимум 3 одновременно взятые ноты с разными высотами
    const uniqueMidis = new Set(cluster.map((n) => n.pitchMidi));
    if (uniqueMidis.size < 3) continue;

    const anchorSec = cluster.at(0)?.startTimeSec ?? 0;
    const byPitchAsc = [...cluster].sort((a, b) => a.pitchMidi - b.pitchMidi);
    const orderedPcs: string[] = [];
    for (const item of byPitchAsc) {
      const pc = Note.pitchClass(Note.fromMidiSharps(item.pitchMidi));
      if (pc && !orderedPcs.includes(pc)) {
        orderedPcs.push(pc);
      }
    }

    if (orderedPcs.length < 3) continue;

    const detected = Chord.detect(orderedPcs.slice(0, 5)).map(normalizeChordName);
    const bestSymbol = detected.at(0);
    if (!bestSymbol) continue;

    const barIndex = Math.max(0, Math.floor((anchorSec + 0.01) / barDurationSec));
    const prevChord = barChords.at(-1);
    // Исключаем наложение подписей при частых ударах внутри одного такта
    if (prevChord && anchorSec - prevChord.timeSec < barDurationSec * 0.42) {
      continue;
    }

    barChords.push({
      barIndex,
      timeSec: anchorSec,
      symbol: bestSymbol,
    });

    if (!seenUnique.has(bestSymbol)) {
      seenUnique.add(bestSymbol);
      uniqueChords.push(bestSymbol);
    }
  }

  return { barChords, uniqueChords };
}

/**
 * Вычисляет оптимальный сдвиг от -4 до +4 полутонов для получения привычных открытых аккордов.
 */
export function findBestAutoTransposeSemitones(
  notes: readonly DetectedMidiNote[],
  bpm: number,
): number {
  if (notes.length < 3) return 0;

  let bestShift = 0;
  let bestScore = -1;
  const candidateShifts = Array.of(0, -1, 1, -2, 2, -3, 3, -4, 4);

  for (const shift of candidateShifts) {
    const shiftedNotes = transposeMidiNotes(notes, shift);
    const { barChords } = detectChordsInBars(shiftedNotes, bpm);
    if (barChords.length === 0) continue;

    let openHits = 0;
    let sharpFlatPenalty = 0;
    for (const item of barChords) {
      if (COMMON_OPEN_CHORDS.has(item.symbol)) {
        openHits += 1;
      }
      if (item.symbol.includes('#') || item.symbol.includes('b')) {
        sharpFlatPenalty += 0.25;
      }
    }

    const ratio = openHits / barChords.length;
    const score = ratio * 10 - sharpFlatPenalty - Math.abs(shift) * 0.18;

    if (score > bestScore) {
      bestScore = score;
      bestShift = shift;
    }
  }

  return bestShift;
}
