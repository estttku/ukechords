import { describe, expect, test } from 'bun:test';
import {
  detectChordsInBars,
  findBestAutoTransposeSemitones,
  transposeMidiNotes,
} from './ai-chord-detect';
import {
  buildMidiBlobFromNotes,
  buildMultiTrackMidiBlob,
  type DetectedMidiNote,
} from './midi-encoder';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

/**
 * Читает 16-битное беззнаковое целое в Big-Endian.
 */
function readUint16BE(bytes: Uint8Array, offset: number): number {
  const b0 = bytes.at(offset) ?? 0;
  const b1 = bytes.at(offset + 1) ?? 0;
  return (b0 << 8) | b1;
}

/**
 * Читает 32-битное беззнаковое целое в Big-Endian.
 */
function readUint32BE(bytes: Uint8Array, offset: number): number {
  const b0 = bytes.at(offset) ?? 0;
  const b1 = bytes.at(offset + 1) ?? 0;
  const b2 = bytes.at(offset + 2) ?? 0;
  const b3 = bytes.at(offset + 3) ?? 0;
  return ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
}

/**
 * Преобразует срез байтов в ASCII-строку.
 */
function bytesToAscii(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += String.fromCharCode(bytes.at(start + i) ?? 0);
  }
  return out;
}

describe(`[${INSTRUMENT_HASH_PREFIX}midi] Генерация Standard MIDI File и автотранспонирование`, () => {
  test('buildMidiBlobFromNotes формирует валидный SMF Format 0 с заголовком MThd и дорожкой MTrk', () => {
    const notes: DetectedMidiNote[] = Array.of(
      { startTimeSec: 0, durationSec: 0.5, pitchMidi: 60, amplitude: 0.8 },
      { startTimeSec: 0.5, durationSec: 0.5, pitchMidi: 64, amplitude: 0.75 },
      { startTimeSec: 1.0, durationSec: 0.5, pitchMidi: 67, amplitude: 0.85 },
    );

    const midi = buildMidiBlobFromNotes(notes, 120);

    // Заголовок MThd (14 байт)
    expect(bytesToAscii(midi, 0, 4)).toBe('MThd');
    expect(readUint32BE(midi, 4)).toBe(6);
    expect(readUint16BE(midi, 8)).toBe(0); // Format 0 (single track)
    expect(readUint16BE(midi, 10)).toBe(1); // 1 track
    expect(readUint16BE(midi, 12)).toBe(480); // 480 ticks per beat

    // Чанк дорожки MTrk
    expect(bytesToAscii(midi, 14, 4)).toBe('MTrk');
    const trackLen = readUint32BE(midi, 18);
    expect(22 + trackLen).toBe(midi.length);

    // Конец дорожки: FF 2F 00
    expect(midi.at(-3)).toBe(0xff);
    expect(midi.at(-2)).toBe(0x2f);
    expect(midi.at(-1)).toBe(0x00);
  });

  test('buildMultiTrackMidiBlob создаёт SMF Format 1 с несколькими дорожками и маркерами аккордов', () => {
    const melody: DetectedMidiNote[] = Array.of({
      startTimeSec: 0,
      durationSec: 0.5,
      pitchMidi: 72,
      amplitude: 0.9,
    });
    const bass: DetectedMidiNote[] = Array.of({
      startTimeSec: 0,
      durationSec: 1.0,
      pitchMidi: 48,
      amplitude: 0.8,
    });

    const midi = buildMultiTrackMidiBlob(
      Array.of(
        {
          trackName: 'Melody',
          channel: 0,
          program: 24,
          notes: melody,
          chordMarkers: Array.of({ timeSec: 0, symbol: 'Cmaj7' }),
        },
        {
          trackName: 'Bass',
          channel: 1,
          program: 25,
          notes: bass,
        },
      ),
      110,
    );

    expect(bytesToAscii(midi, 0, 4)).toBe('MThd');
    expect(readUint16BE(midi, 8)).toBe(1); // Format 1 (multi-track)
    expect(readUint16BE(midi, 10)).toBe(2); // 2 tracks

    const fullAscii = bytesToAscii(midi, 0, midi.length);
    expect(fullAscii).toContain('Melody');
    expect(fullAscii).toContain('Bass');
    expect(fullAscii).toContain('Cmaj7');
  });

  test('detectChordsInBars распознаёт одновременные аккорды и игнорирует одиночные ноты перебора', () => {
    // Такт 1 (0.0s): одновременный удар C (C4=60, E4=64, G4=67)
    // Такт 2 (2.0s): одновременный удар Am (A3=57, C4=60, E4=64)
    const chordStrums: DetectedMidiNote[] = Array.of(
      { startTimeSec: 0.0, durationSec: 1.5, pitchMidi: 60, amplitude: 0.8 },
      { startTimeSec: 0.01, durationSec: 1.5, pitchMidi: 64, amplitude: 0.8 },
      { startTimeSec: 0.02, durationSec: 1.5, pitchMidi: 67, amplitude: 0.8 },
      { startTimeSec: 2.0, durationSec: 1.5, pitchMidi: 57, amplitude: 0.8 },
      { startTimeSec: 2.01, durationSec: 1.5, pitchMidi: 60, amplitude: 0.8 },
      { startTimeSec: 2.02, durationSec: 1.5, pitchMidi: 64, amplitude: 0.8 },
    );

    const detected = detectChordsInBars(chordStrums, 120, 4);
    expect(detected.uniqueChords).toEqual(Array.of('C', 'Am'));
    expect(detected.barChords.at(0)?.barIndex).toBe(0);
    expect(detected.barChords.at(1)?.barIndex).toBe(1);

    // Арпеджио (ноты с шагом 250 мс) не должно давать ложных аккордов
    const arpeggio: DetectedMidiNote[] = Array.of(
      { startTimeSec: 0.0, durationSec: 0.3, pitchMidi: 60, amplitude: 0.8 },
      { startTimeSec: 0.25, durationSec: 0.3, pitchMidi: 64, amplitude: 0.8 },
      { startTimeSec: 0.5, durationSec: 0.3, pitchMidi: 67, amplitude: 0.8 },
    );
    expect(detectChordsInBars(arpeggio, 120, 4).barChords).toEqual([]);
  });

  test('findBestAutoTransposeSemitones подбирает удобный сдвиг в открытые аккорды (C# -> C)', () => {
    // Аккорды C# (61, 65, 68) и G# (56, 60, 63) -> при сдвиге на -1 полутон превращаются в C и G
    const sharpChords: DetectedMidiNote[] = Array.of(
      { startTimeSec: 0.0, durationSec: 1.5, pitchMidi: 61, amplitude: 0.8 },
      { startTimeSec: 0.0, durationSec: 1.5, pitchMidi: 65, amplitude: 0.8 },
      { startTimeSec: 0.0, durationSec: 1.5, pitchMidi: 68, amplitude: 0.8 },
      { startTimeSec: 2.0, durationSec: 1.5, pitchMidi: 56, amplitude: 0.8 },
      { startTimeSec: 2.0, durationSec: 1.5, pitchMidi: 60, amplitude: 0.8 },
      { startTimeSec: 2.0, durationSec: 1.5, pitchMidi: 63, amplitude: 0.8 },
    );

    const bestShift = findBestAutoTransposeSemitones(sharpChords, 120);
    expect(bestShift).toBe(-1);

    const shifted = transposeMidiNotes(sharpChords, bestShift);
    const afterChords = detectChordsInBars(shifted, 120, 4);
    expect(afterChords.uniqueChords).toEqual(Array.of('C', 'G'));
  });
});
