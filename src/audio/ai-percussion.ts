import type { DetectedMidiNote } from './midi-encoder';

export interface DetectedPercussionEvent {
  timeSec: number;
  velocity: number;
  kind: 'chuck' | 'tap';
}

/**
 * Распознаёт перкуссионные удары по деке (tap) и скрежет по заглушенным струнам (chuck) из моно-буфера 22050 Гц.
 */
export function detectPercussiveEventsFromSamples(
  samples: Float32Array,
  sampleRate: number,
  longNoteTimesSec: readonly number[],
): DetectedPercussionEvent[] {
  const totalSamples = samples.length;
  if (totalSamples < sampleRate * 0.2) return [];

  // Шаг анализа: 10 мс
  const hopSamples = Math.max(1, Math.floor(sampleRate * 0.01));
  const totalFrames = Math.floor(totalSamples / hopSamples);
  if (totalFrames < 10) return [];

  const rmsEnergy = new Float32Array(totalFrames);
  const zcrRate = new Float32Array(totalFrames);

  for (let f = 0; f < totalFrames; f += 1) {
    let sumSq = 0;
    let zeroCrossings = 0;
    const startSample = f * hopSamples;
    let prevSign = 0;

    for (let i = 0; i < hopSamples; i += 1) {
      const sample = samples[startSample + i] ?? 0;
      sumSq += sample * sample;

      const sign = sample >= 0 ? 1 : -1;
      if (i > 0 && sign !== prevSign) {
        zeroCrossings += 1;
      }
      prevSign = sign;
    }

    rmsEnergy[f] = Math.sqrt(sumSq / hopSamples);
    zcrRate[f] = zeroCrossings / hopSamples;
  }

  const localAvg = new Float32Array(totalFrames);
  const ratios: number[] = [];
  const windowHalf = 7;
  let maxRms = 0;

  for (let f = 0; f < totalFrames; f += 1) {
    const e = rmsEnergy[f] ?? 0;
    if (e > maxRms) maxRms = e;

    let sum = 0;
    let count = 0;
    for (
      let k = Math.max(0, f - windowHalf);
      k <= Math.min(totalFrames - 1, f + windowHalf);
      k += 1
    ) {
      sum += rmsEnergy[k] ?? 0;
      count += 1;
    }
    const bg = count > 0 ? sum / count : 0.0001;
    localAvg[f] = bg;

    if (e > 0.01 && bg > 0.001) {
      ratios.push(e / bg);
    }
  }

  ratios.sort((a, b) => a - b);
  const p92 = ratios.at(Math.floor(ratios.length * 0.92)) ?? 2.2;
  const adaptiveSensitivity = Math.min(3.2, Math.max(1.65, p92 * 0.85));
  const noiseFloor = Math.max(0.015, maxRms * 0.06);

  const events: DetectedPercussionEvent[] = [];
  const minCooldownSec = 0.13;
  let lastEventTime = -1;
  const sortedLongNotes = Array.from(longNoteTimesSec).sort((a, b) => a - b);

  for (let f = 2; f < totalFrames - 7; f += 1) {
    const curr = rmsEnergy[f] ?? 0;
    const prev = rmsEnergy[f - 1] ?? 0;
    const after40ms = rmsEnergy[f + 4] ?? 0;
    const after70ms = rmsEnergy[f + 7] ?? 0;
    const bg = localAvg[f] ?? 0.0001;

    if (curr < noiseFloor) continue;

    const isSharpPeak = curr > bg * adaptiveSensitivity && curr > prev * 1.35;
    const isFastDecay = after40ms < curr * 0.65 && after70ms < curr * 0.45;
    if (!isSharpPeak || !isFastDecay) continue;

    const timeSec = f * 0.01;
    if (timeSec - lastEventTime < minCooldownSec) continue;

    const isNearLongNote = sortedLongNotes.some((t) => Math.abs(t - timeSec) <= 0.04);
    if (isNearLongNote) continue;

    lastEventTime = timeSec;
    const frameZcr = zcrRate[f] ?? 0.2;
    const kind = frameZcr > 0.09 ? 'chuck' : 'tap';
    const velocity = Math.min(0.95, Math.max(0.4, (curr / (maxRms || 1)) * 1.4));

    events.push({ timeSec, velocity, kind });
  }

  return events;
}

/**
 * Преобразует распознанные перкуссионные события в MIDI-ноты стандартной ударной карты GM (канал 10).
 */
export function buildPercussionMidiNotes(
  events: readonly DetectedPercussionEvent[],
): DetectedMidiNote[] {
  return events.map((ev) => ({
    startTimeSec: ev.timeSec,
    durationSec: 0.14,
    // 38 = Acoustic Snare (акцентный щелчок по струнам), 37 = Side Stick (чёткий удар по деке)
    pitchMidi: ev.kind === 'chuck' ? 38 : 37,
    amplitude: 1,
  }));
}
