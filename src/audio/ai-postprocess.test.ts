import { describe, expect, test } from 'bun:test';
import {
  applyAiPostProcessing,
  DEFAULT_POST_PROCESS_SETTINGS,
  type PostProcessSettings,
} from './ai-postprocess';
import {
  estimateTempoBpmFromNotes,
  quantizeNotesToSmartGrid,
  snapNotesToMusicalKey,
} from './ai-rhythm-tools';
import type { DetectedMidiNote } from './midi-encoder';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

/**
 * Создаёт конфигурацию постобработки со всеми выключенными фильтрами, кроме указанных.
 */
function buildIsolatedSettings(overrides: Partial<PostProcessSettings>): PostProcessSettings {
  return {
    ...DEFAULT_POST_PROCESS_SETTINGS,
    enabled: true,
    noiseFilter: false,
    mergeLegato: false,
    debounceRetrigger: false,
    suppressSemitones: false,
    suppressHarmonics: false,
    suppressPercussion: false,
    graceNoteCleaner: false,
    chordChangeDamper: false,
    alignStrums: false,
    limitPolyphony: false,
    normalizeVelocity: false,
    quantizeGrid: false,
    splitBassMelody: false,
    addPercussionTrack: false,
    keySnapEnabled: false,
    ...overrides,
  };
}

describe(`[${INSTRUMENT_HASH_PREFIX}ai-postprocess] Постобработка ИИ-транскрибации и ритм-инструменты`, () => {
  test('Фильтр тихого шума (noiseFilter) и склейка легато-нот (mergeLegato)', () => {
    const raw: DetectedMidiNote[] = Array.of(
      { startTimeSec: 0.0, durationSec: 0.3, pitchMidi: 60, amplitude: 0.12 }, // шум < 0.24
      { startTimeSec: 0.5, durationSec: 0.25, pitchMidi: 64, amplitude: 0.75 },
      { startTimeSec: 0.79, durationSec: 0.25, pitchMidi: 64, amplitude: 0.8 }, // разрыв 40 мс -> склеится
    );

    const settings = buildIsolatedSettings({
      noiseFilter: true,
      mergeLegato: true,
      legatoGapMs: 80,
    });

    const { notes } = applyAiPostProcessing(raw, 'ukulele-high-g', settings);
    expect(notes.length).toBe(1);
    expect(notes.at(0)?.pitchMidi).toBe(64);
    expect(notes.at(0)?.durationSec).toBeCloseTo(0.54, 2);
  });

  test('Подавление дребезга (debounce), промахов ±1 полутон и октавных обертонов (+12)', () => {
    const raw: DetectedMidiNote[] = Array.of(
      { startTimeSec: 0.0, durationSec: 0.5, pitchMidi: 60, amplitude: 0.85 }, // основной тон C4
      { startTimeSec: 0.02, durationSec: 0.3, pitchMidi: 60, amplitude: 0.6 }, // повторный дребезг < 55 мс
      { startTimeSec: 0.01, durationSec: 0.3, pitchMidi: 61, amplitude: 0.4 }, // промах +1 полутон C#4
      { startTimeSec: 0.01, durationSec: 0.3, pitchMidi: 72, amplitude: 0.5 }, // октавный обертон C5
    );

    const settings = buildIsolatedSettings({
      debounceRetrigger: true,
      suppressSemitones: true,
      suppressHarmonics: true,
    });

    const { notes } = applyAiPostProcessing(raw, 'ukulele-high-g', settings);
    expect(notes.length).toBe(1);
    expect(notes.at(0)?.pitchMidi).toBe(60);
  });

  test('Глушение хвостов при смене аккорда, выравнивание боя и лимит полифонии (4 голоса на укулеле)', () => {
    const raw: DetectedMidiNote[] = Array.of(
      // Тянущаяся старая нота
      { startTimeSec: 0.0, durationSec: 1.5, pitchMidi: 60, amplitude: 0.8 },
      // Новый аккорд в 0.50..0.52 сек из 5 нот (одна лишняя для 4-струнного укулеле)
      { startTimeSec: 0.5, durationSec: 0.6, pitchMidi: 62, amplitude: 0.85 },
      { startTimeSec: 0.51, durationSec: 0.6, pitchMidi: 65, amplitude: 0.82 },
      { startTimeSec: 0.515, durationSec: 0.6, pitchMidi: 69, amplitude: 0.8 },
      { startTimeSec: 0.52, durationSec: 0.6, pitchMidi: 72, amplitude: 0.78 },
      { startTimeSec: 0.525, durationSec: 0.6, pitchMidi: 76, amplitude: 0.3 }, // самый тихий 5-й голос
    );

    const settings = buildIsolatedSettings({
      chordChangeDamper: true,
      alignStrums: true,
      strumAlignMs: 35,
      limitPolyphony: true,
    });

    const { notes } = applyAiPostProcessing(raw, 'ukulele-high-g', settings);
    // Старая нота обрезана до 0.50 сек, а из 5 нот нового аккорда оставлены 4 сильнейшие
    const oldNote = notes.find((n) => n.pitchMidi === 60);
    expect(oldNote?.durationSec).toBeCloseTo(0.49, 2);

    const chordNotes = notes.filter((n) => n.startTimeSec >= 0.49);
    expect(chordNotes.length).toBe(4);
    expect(chordNotes.every((n) => n.startTimeSec === 0.5)).toBe(true);
    expect(chordNotes.some((n) => n.pitchMidi === 76)).toBe(false);
  });

  test('Определение темпа BPM, квантование к сетке и притяжение к ступеням тональности', () => {
    // Ровные четверти при 120 BPM (шаг 0.50 сек)
    const steadyNotes: DetectedMidiNote[] = Array.of(
      { startTimeSec: 0.0, durationSec: 0.45, pitchMidi: 60, amplitude: 0.8 },
      { startTimeSec: 0.51, durationSec: 0.45, pitchMidi: 62, amplitude: 0.8 },
      { startTimeSec: 1.0, durationSec: 0.45, pitchMidi: 64, amplitude: 0.8 },
      { startTimeSec: 1.49, durationSec: 0.45, pitchMidi: 65, amplitude: 0.8 },
      { startTimeSec: 2.0, durationSec: 0.45, pitchMidi: 67, amplitude: 0.8 },
    );

    const bpm = estimateTempoBpmFromNotes(steadyNotes);
    expect(Math.abs(bpm - 120)).toBeLessThanOrEqual(3);

    const quantized = quantizeNotesToSmartGrid(steadyNotes, {
      bpm: 120,
      strengthPercent: 100,
      fillShortGaps: true,
    });
    expect(quantized.at(1)?.startTimeSec).toBe(0.5);
    expect(quantized.at(3)?.startTimeSec).toBe(1.5);

    // Нота C# (61) в тональности C major должна притянуться к C (60)
    const withOutOfKey: DetectedMidiNote[] = Array.of({
      startTimeSec: 0,
      durationSec: 0.5,
      pitchMidi: 61,
      amplitude: 0.8,
    });
    const snapped = snapNotesToMusicalKey(withOutOfKey, 'C major');
    expect(snapped.at(0)?.pitchMidi).toBe(60);
  });
});
