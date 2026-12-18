import { describe, expect, test } from 'bun:test';
import { buildTranscribedResultName } from './ai-filename';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

describe(`[${INSTRUMENT_HASH_PREFIX}ai-filename] Формирование имён выходных MIDI-файлов`, () => {
  test('Без обрезки аудио возвращает чистое базовое имя с параметрами порогов', () => {
    const name = buildTranscribedResultName({
      sourceFileName: 'Island_Melody.mp3',
      startSec: 0,
      endSec: 45.0,
      totalDurationSec: 45.0,
      onsetThreshold: 0.55,
      frameThreshold: 0.45,
      minNoteDurationMs: 80,
    });

    expect(name).toBe('Island_Melody (0.55, 0.45, 80)');
  });

  test('При обрезке фрагмента добавляет интервал времени [start-end] с поддержкой минут', () => {
    const shortTrim = buildTranscribedResultName({
      sourceFileName: 'cover.wav',
      startSec: 5.2,
      endSec: 24.8,
      totalDurationSec: 120.0,
      onsetThreshold: 0.4,
      frameThreshold: 0.3,
      minNoteDurationMs: 60,
    });
    expect(shortTrim).toBe('cover [5.2s-24.8s] (0.40, 0.30, 60)');

    const longTrim = buildTranscribedResultName({
      sourceFileName: 'concert.mp4',
      startSec: 65.4,
      endSec: 130.0,
      totalDurationSec: 300.0,
      onsetThreshold: 0.6,
      frameThreshold: 0.5,
      minNoteDurationMs: 100,
    });
    expect(longTrim).toBe('concert [1:05.4-2:10.0] (0.60, 0.50, 100)');
  });
});
