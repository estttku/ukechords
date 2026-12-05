import { Key, Note } from '@tonaljs/tonal';
import type { DetectedMidiNote } from './midi-encoder';

export interface SmartQuantizeOptions {
  bpm: number;
  strengthPercent?: number;
  fillShortGaps?: boolean;
}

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
 * Находит ближайшую точку сетки (двоичной 1/8 + 1/16 или триольной 1/8T) и шаг длительности для заданного момента времени.
 */
function snapTimeWithTripletSupport(
  timeSec: number,
  beatSec: number,
  isFastPassage: boolean,
): { targetSec: number; unitStepSec: number } {
  const eighthSec = beatSec / 2;
  const sixteenthSec = beatSec / 4;
  const tripletEighthSec = beatSec / 3;

  const binaryStep = isFastPassage ? sixteenthSec : eighthSec;
  const binarySnap = Math.round(timeSec / binaryStep) * binaryStep;
  const binaryErr = Math.abs(timeSec - binarySnap);

  const tripletSnap = Math.round(timeSec / tripletEighthSec) * tripletEighthSec;
  const tripletErr = Math.abs(timeSec - tripletSnap);

  // Выбираем триольную сетку, только если она попадает в атаку заметно точнее двоичной
  if (tripletErr < binaryErr * 0.55 && tripletErr < tripletEighthSec * 0.28) {
    return { targetSec: tripletSnap, unitStepSec: tripletEighthSec };
  }

  return { targetSec: binarySnap, unitStepSec: binaryStep };
}

/**
 * Выполняет кластерное квантование аккордов с поддержкой триолей, силой привязки и устранением лишних пауз.
 */
export function quantizeNotesToSmartGrid(
  notes: readonly DetectedMidiNote[],
  options: SmartQuantizeOptions,
): DetectedMidiNote[] {
  if (notes.length === 0) {
    return [];
  }

  const safeBpm = Math.max(40, Math.min(240, options.bpm || 120));
  const strength = Math.max(0, Math.min(1, (options.strengthPercent ?? 85) / 100));
  const fillShortGaps = options.fillShortGaps ?? true;

  const beatSec = 60 / safeBpm;
  const eighthSec = beatSec / 2;

  const sorted = [...notes].sort((a, b) => a.startTimeSec - b.startTimeSec).map((n) => ({ ...n }));

  // Шаг 1: Группируем одновременные ноты аккорда (в пределах 45 мс) в единые кластеры
  const clusters: DetectedMidiNote[][] = [];
  for (const note of sorted) {
    const lastCluster = clusters.at(-1);
    const anchorNote = lastCluster?.at(0);
    if (lastCluster && anchorNote && note.startTimeSec - anchorNote.startTimeSec <= 0.045) {
      lastCluster.push(note);
    } else {
      clusters.push(Array.of(note));
    }
  }

  // Шаг 2: Выравниваем каждый кластер по адаптивной сетке (1/8, 1/16 или триоли 1/8T) с заданной силой
  for (let cIdx = 0; cIdx < clusters.length; cIdx += 1) {
    const cluster = clusters[cIdx];
    const firstNote = cluster?.at(0);
    if (!cluster || !firstNote) continue;

    const prevClusterStart = cIdx > 0 ? clusters.at(cIdx - 1)?.at(0)?.startTimeSec : undefined;
    const isFastPassage =
      prevClusterStart !== undefined &&
      firstNote.startTimeSec - prevClusterStart < eighthSec * 0.78;

    const { targetSec, unitStepSec } = snapTimeWithTripletSupport(
      firstNote.startTimeSec,
      beatSec,
      isFastPassage,
    );

    const blendedStart = firstNote.startTimeSec + (targetSec - firstNote.startTimeSec) * strength;
    const safeStart = Math.max(0, Number(blendedStart.toFixed(4)));

    for (const note of cluster) {
      const rawDurSteps = Math.max(1, Math.round(note.durationSec / unitStepSec));
      const targetDur = Math.min(beatSec * 4, rawDurSteps * unitStepSec);
      const blendedDur = note.durationSec + (targetDur - note.durationSec) * strength;
      note.startTimeSec = safeStart;
      note.durationSec = Math.max(0.05, Number(blendedDur.toFixed(4)));
    }
  }

  // Шаг 3: Заполнение коротких межкластерных пауз (< 1/8 доли), чтобы в партитуре не было лишних флажков пауз
  if (fillShortGaps && clusters.length > 1) {
    for (let cIdx = 0; cIdx < clusters.length - 1; cIdx += 1) {
      const currCluster = clusters[cIdx];
      const nextCluster = clusters[cIdx + 1];
      const nextStart = nextCluster?.at(0)?.startTimeSec;
      if (!currCluster || nextStart === undefined) continue;

      for (const note of currCluster) {
        const noteEnd = note.startTimeSec + note.durationSec;
        const gap = nextStart - noteEnd;
        if (gap > 0.005 && gap < eighthSec * 0.95) {
          note.durationSec = Number((nextStart - note.startTimeSec).toFixed(4));
        }
      }
    }
  }

  // Гарантируем, что самая первая нота после квантования остаётся на 0.0000 с
  const firstStart = sorted.at(0)?.startTimeSec ?? 0;
  if (firstStart > 0) {
    for (const n of sorted) {
      n.startTimeSec = Math.max(0, Number((n.startTimeSec - firstStart).toFixed(4)));
    }
  }

  return sorted;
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
