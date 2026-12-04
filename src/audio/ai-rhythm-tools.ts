import { Key, Note } from '@tonaljs/tonal';
import type { DetectedMidiNote } from './midi-encoder';

/**
 * Вычисляет наиболее вероятный темп композиции (65..180 BPM) по интервалам между атаками нот.
 */
export function estimateTempoBpmFromNotes(notes: readonly DetectedMidiNote[]): number {
  if (notes.length < 4) {
    return 120;
  }

  const onsetTimes: number[] = [];
  for (const n of notes) {
    const last = onsetTimes.at(-1);
    if (last === undefined || n.startTimeSec - last > 0.06) {
      onsetTimes.push(n.startTimeSec);
    }
  }

  if (onsetTimes.length < 4) {
    return 120;
  }

  const bpmHistogram = new Map<number, number>();
  for (let i = 0; i < onsetTimes.length; i += 1) {
    const t1 = onsetTimes.at(i) ?? 0;
    for (let j = i + 1; j < Math.min(onsetTimes.length, i + 6); j += 1) {
      const t2 = onsetTimes.at(j) ?? 0;
      const dt = t2 - t1;
      if (dt < 0.25 || dt > 1.8) continue;

      let candidateBpm = 60 / dt;
      while (candidateBpm < 72) candidateBpm *= 2;
      while (candidateBpm > 168) candidateBpm /= 2;

      const rounded = Math.round(candidateBpm);
      bpmHistogram.set(rounded, (bpmHistogram.get(rounded) ?? 0) + 1);
    }
  }

  let bestBpm = 120;
  let bestVotes = 0;
  for (const [bpmVal, votes] of bpmHistogram.entries()) {
    if (votes > bestVotes) {
      bestVotes = votes;
      bestBpm = bpmVal;
    }
  }
  return bestBpm;
}

/**
 * Мягко квантует ноты под реальный темп трека с приоритетом сетки 1/8 (убирает лишние 16-е паузы).
 */
export function quantizeNotesToSmartGrid(
  notes: readonly DetectedMidiNote[],
  bpm: number,
): DetectedMidiNote[] {
  const beatSec = 60 / bpm;
  const eighthSec = beatSec / 2;
  const sixteenthSec = beatSec / 4;

  return notes.map((n, idx) => {
    const prev = idx > 0 ? notes.at(idx - 1) : undefined;
    const isFastPassage =
      prev !== undefined && n.startTimeSec - prev.startTimeSec < eighthSec * 0.75;
    const gridStep = isFastPassage ? sixteenthSec : eighthSec;

    const snappedStart = Math.round(n.startTimeSec / gridStep) * gridStep;
    const snappedDur = Math.max(gridStep, Math.round(n.durationSec / eighthSec) * eighthSec);

    return {
      ...n,
      startTimeSec: snappedStart,
      durationSec: Math.min(beatSec * 4, snappedDur),
    };
  });
}

/**
 * Притягивает хроматические промахи нейросети к ближайшей ступени выбранной тональности (например, "C major" или "A minor").
 */
export function snapNotesToMusicalKey(
  notes: readonly DetectedMidiNote[],
  keySignature: string,
): DetectedMidiNote[] {
  const parts = keySignature.trim().split(/\s+/);
  const tonic = parts.at(0) ?? 'C';
  const mode = parts.at(1) === 'minor' ? 'minor' : 'major';

  const scaleNotes =
    mode === 'minor' ? Key.minorKey(tonic).natural.scale : Key.majorKey(tonic).scale;
  const allowedChromas = new Set<number>();
  for (const sn of scaleNotes) {
    const ch = Note.chroma(sn);
    if (ch !== undefined) allowedChromas.add(ch);
  }

  if (allowedChromas.size === 0) {
    return Array.from(notes);
  }

  return notes.map((n) => {
    const pitchClassChroma = ((n.pitchMidi % 12) + 12) % 12;
    if (allowedChromas.has(pitchClassChroma)) {
      return n;
    }
    const downChroma = (((n.pitchMidi - 1) % 12) + 12) % 12;
    if (allowedChromas.has(downChroma)) {
      return { ...n, pitchMidi: n.pitchMidi - 1 };
    }
    return { ...n, pitchMidi: n.pitchMidi + 1 };
  });
}
