import { describe, expect, test } from 'bun:test';
import { getNoteMidiCached, midiToFrequency } from '../theory/fretboard-math';
import { getStandardTunings } from '../utils/preset-toml';
import { detectPitchMPM } from './pitch-detector';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const SAMPLE_RATE = 44100;
const BUFFER_SIZE = 2048;

/**
 * Генерирует синтезированный сигнал струны укулеле (основной тон + 2-я и 3-я гармоники).
 */
function synthesizePluckedWave(
  frequencyHz: number,
  amplitude = 0.45,
  withHarmonics = true,
): Float32Array {
  const buf = new Float32Array(BUFFER_SIZE);
  for (let i = 0; i < BUFFER_SIZE; i += 1) {
    const t = i / SAMPLE_RATE;
    const fundamental = Math.sin(2 * Math.PI * frequencyHz * t);
    if (!withHarmonics) {
      buf[i] = amplitude * fundamental;
    } else {
      const h2 = 0.35 * Math.sin(2 * Math.PI * frequencyHz * 2 * t);
      const h3 = 0.15 * Math.sin(2 * Math.PI * frequencyHz * 3 * t);
      buf[i] = amplitude * (fundamental + h2 + h3);
    }
  }
  return buf;
}

describe(`[${INSTRUMENT_HASH_PREFIX}tuner] Хроматический тюнер detectPitchMPM: строи укулеле и точность`, () => {
  test('Точно распознаёт все открытые струны стандартных строёв укулеле (High-G, Low-G, Baritone, D-Tuning)', () => {
    const tunings = getStandardTunings();
    const tuningEntries = Array.of(
      { id: 'high-g', notes: tunings['high-g'] },
      { id: 'low-g', notes: tunings['low-g'] },
      { id: 'baritone', notes: tunings.baritone },
      { id: 'd-tuning', notes: tunings['d-tuning'] },
    );

    for (const entry of tuningEntries) {
      for (const noteName of entry.notes) {
        const expectedFreq = midiToFrequency(getNoteMidiCached(noteName));
        const wave = synthesizePluckedWave(expectedFreq, 0.45, true);
        const result = detectPitchMPM(wave, SAMPLE_RATE);

        expect(result).not.toBeNull();
        expect(result?.noteName).toBe(noteName);
        expect(Math.abs(result?.centsOff ?? 99)).toBeLessThanOrEqual(2);
        expect(Math.abs((result?.frequency ?? 0) - expectedFreq)).toBeLessThan(1.0);
        expect(result?.clarity ?? 0).toBeGreaterThan(0.85);
      }
    }
  });

  test('Точно измеряет расстройку в центах (+25 cents и -30 cents) для ля первой октавы (A4 = 440 Гц)', () => {
    const baseFreq = 440;

    const sharpFreq = baseFreq * 2 ** (25 / 1200);
    const sharpResult = detectPitchMPM(synthesizePluckedWave(sharpFreq, 0.4, false), SAMPLE_RATE);
    expect(sharpResult?.noteName).toBe('A4');
    expect(Math.abs((sharpResult?.centsOff ?? 0) - 25)).toBeLessThanOrEqual(2);

    const flatFreq = baseFreq * 2 ** (-30 / 1200);
    const flatResult = detectPitchMPM(synthesizePluckedWave(flatFreq, 0.4, false), SAMPLE_RATE);
    expect(flatResult?.noteName).toBe('A4');
    expect(Math.abs((flatResult?.centsOff ?? 0) - -30)).toBeLessThanOrEqual(2);
  });

  test('Отсекает тишину, слабый фоновый шум и частоты вне диапазона укулеле (< 110 Гц и > 1200 Гц)', () => {
    // Полная тишина
    const silence = new Float32Array(BUFFER_SIZE);
    expect(detectPitchMPM(silence, SAMPLE_RATE)).toBeNull();

    // Очень тихий сигнал ниже порога RMS < 0.012
    const quietHum = synthesizePluckedWave(440, 0.004, false);
    expect(detectPitchMPM(quietHum, SAMPLE_RATE)).toBeNull();

    // Слишком низкая басовая частота (E2 = 82.4 Гц — ниже диапазона укулеле)
    const tooLow = synthesizePluckedWave(82.41, 0.5, false);
    expect(detectPitchMPM(tooLow, SAMPLE_RATE)).toBeNull();

    // Слишком высокий свист (1500 Гц — выше диапазона укулеле)
    const tooHigh = synthesizePluckedWave(1500, 0.5, false);
    expect(detectPitchMPM(tooHigh, SAMPLE_RATE)).toBeNull();
  });
});
