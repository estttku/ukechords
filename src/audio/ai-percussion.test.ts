import { describe, expect, test } from 'bun:test';
import { buildPercussionMidiNotes, detectPercussiveEventsFromSamples } from './ai-percussion';
import { DEFAULT_POST_PROCESS_SETTINGS } from './ai-postprocess';
import { buildPreviewAndMidiFromCache, type CachedNeuralSession } from './ai-preview-engine';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

describe(`[${INSTRUMENT_HASH_PREFIX}ai-percussion] Распознавание перкуссии и превью-движок`, () => {
  test('Распознаёт перкуссионные всплески (tap / chuck) и преобразует их в MIDI-ноты GM (37 / 38)', () => {
    const sampleRate = 22050;
    const totalSamples = sampleRate * 2; // 2 секунды
    const samples = new Float32Array(totalSamples);

    // Имитируем резкий перкуссионный удар длительностью 15 мс на отметке 0.50 сек
    const hitStart = Math.floor(sampleRate * 0.5);
    const hitLen = Math.floor(sampleRate * 0.015);
    for (let i = 0; i < hitLen; i += 1) {
      const env = 1 - i / hitLen;
      // Низкочастотный импульс (tap)
      samples[hitStart + i] = 0.85 * env * Math.sin((2 * Math.PI * 180 * i) / sampleRate);
    }

    const events = detectPercussiveEventsFromSamples(samples, sampleRate, []);
    expect(events.length).toBeGreaterThanOrEqual(1);
    const hit = events.at(0);
    expect(hit).toBeDefined();
    expect(Math.abs((hit?.timeSec ?? 0) - 0.5)).toBeLessThanOrEqual(0.03);

    const midiPerc = buildPercussionMidiNotes(events);
    expect(midiPerc.length).toBe(events.length);
    expect(Array.of(37, 38).includes(midiPerc.at(0)?.pitchMidi ?? 0)).toBe(true);
  });

  test('Не путает длинную тянущуюся ноту с перкуссионным ударом', () => {
    const sampleRate = 22050;
    const samples = new Float32Array(sampleRate * 2);
    const start = Math.floor(sampleRate * 0.4);
    const len = Math.floor(sampleRate * 0.4); // 400 мс (длинная нота)
    for (let i = 0; i < len; i += 1) {
      samples[start + i] = 0.6 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
    }

    const events = detectPercussiveEventsFromSamples(samples, sampleRate, Array.of(0.4));
    expect(events.length).toBe(0);
  });

  test('buildPreviewAndMidiFromCache обрезает начальную тишину, строит такты и считает уникальные аккорды', () => {
    const session: CachedNeuralSession = {
      neuralSignature: 'test-sig-1',
      fileName: 'ukulele-demo.wav',
      channelMode: 'mono',
      instrumentPreset: 'ukulele-high-g',
      minNoteDurationMs: 80,
      startSec: 0,
      endSec: 4,
      totalDurationSec: 4,
      // Ноты начинаются с задержкой 0.60 сек (должна быть обрезана до 0.00 сек)
      primaryRawNotes: Array.of(
        { startTimeSec: 0.6, durationSec: 1.2, pitchMidi: 60, amplitude: 0.85 }, // C4
        { startTimeSec: 0.61, durationSec: 1.2, pitchMidi: 64, amplitude: 0.82 }, // E4
        { startTimeSec: 0.62, durationSec: 1.2, pitchMidi: 67, amplitude: 0.8 }, // G4
      ),
      secondaryRawNotes: null,
      mono22kSamples: new Float32Array(22050 * 4),
    };

    const preview = buildPreviewAndMidiFromCache(session, DEFAULT_POST_PROCESS_SETTINGS, false, 0);

    expect(preview.notes.at(0)?.startTimeSec).toBe(0);
    expect(preview.uniqueChords).toContain('C');
    expect(preview.midiBytes.length).toBeGreaterThan(30);
  });
});
