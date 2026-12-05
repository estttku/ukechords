export interface DetectedMidiNote {
  startTimeSec: number;
  durationSec: number;
  pitchMidi: number;
  amplitude: number;
  pitchBends?: readonly number[];
}

export interface MidiChordMarker {
  timeSec: number;
  symbol: string;
}

export interface MidiTrackInput {
  trackName: string;
  channel: number;
  program: number;
  notes: readonly DetectedMidiNote[];
  chordMarkers?: readonly MidiChordMarker[];
}

/**
 * Кодирует целое число в формат Variable Length Quantity (VLQ) стандарта MIDI.
 */
function encodeVlq(value: number): number[] {
  let buffer = value & 0x7f;
  const bytes: number[] = [];
  let v = value >> 7;
  while (v > 0) {
    buffer <<= 8;
    buffer |= (v & 0x7f) | 0x80;
    v >>= 7;
  }
  while (true) {
    bytes.push(buffer & 0xff);
    if (buffer & 0x80) {
      buffer >>= 8;
    } else {
      break;
    }
  }
  return bytes;
}

/**
 * Записывает 32-битное целое число в Big-Endian.
 */
function writeUint32BE(val: number): number[] {
  return Array.of((val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff);
}

/**
 * Записывает 16-битное целое число в Big-Endian.
 */
function writeUint16BE(val: number): number[] {
  return Array.of((val >>> 8) & 0xff, val & 0xff);
}

/**
 * Кодирует ASCII-текст в MIDI Meta Event (0x03 = Track Name, 0x06 = Marker для букв аккордов).
 */
function buildAsciiMetaPayload(metaType: number, text: string): number[] {
  const asciiBytes: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    asciiBytes.push(text.charCodeAt(i) & 0x7f);
  }
  return Array.of(0xff, metaType, asciiBytes.length, ...asciiBytes);
}

/**
 * Формирует байты одной дорожки MTrk из списка нот на заданном MIDI-канале.
 */
function buildSingleTrackChunk(
  track: MidiTrackInput,
  bpm: number,
  ticksPerBeat: number,
  includeTempoMeta: boolean,
): number[] {
  const secondsPerBeat = 60 / bpm;
  const ch = track.channel & 0x0f;

  interface RawMidiEvent {
    tick: number;
    priority: number;
    bytes: number[];
  }

  const events: RawMidiEvent[] = [];

  if (includeTempoMeta) {
    // Явно задаём размер 4/4 на нулевом тике, чтобы нотные редакторы (MuseScore) не добавляли пустой первый такт
    events.push({
      tick: 0,
      priority: 0,
      bytes: Array.of(0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08),
    });

    const microsecPerBeat = Math.round(60_000_000 / bpm);
    events.push({
      tick: 0,
      priority: 0,
      bytes: Array.of(
        0xff,
        0x51,
        0x03,
        (microsecPerBeat >>> 16) & 0xff,
        (microsecPerBeat >>> 8) & 0xff,
        microsecPerBeat & 0xff,
      ),
    });
  }

  events.push({
    tick: 0,
    priority: 1,
    bytes: Array.of(0xc0 | ch, track.program & 0x7f),
  });

  if (track.chordMarkers) {
    const emittedChordTicks = new Set<number>();
    for (const marker of track.chordMarkers) {
      const markerTick = Math.max(0, Math.round((marker.timeSec / secondsPerBeat) * ticksPerBeat));
      if (emittedChordTicks.has(markerTick)) continue;
      emittedChordTicks.add(markerTick);

      // 0x01 (Text Event) записывает чистое название аккорда один раз на дорожке инструмента
      events.push({
        tick: markerTick,
        priority: 0,
        bytes: buildAsciiMetaPayload(0x01, marker.symbol),
      });
    }
  }

  for (const note of track.notes) {
    const clampedPitch = Math.max(0, Math.min(127, Math.round(note.pitchMidi)));
    const velocity = Math.max(20, Math.min(127, Math.round(note.amplitude * 127)));
    const startTick = Math.max(0, Math.round((note.startTimeSec / secondsPerBeat) * ticksPerBeat));
    const endTick = Math.max(
      startTick + 24,
      Math.round(((note.startTimeSec + note.durationSec) / secondsPerBeat) * ticksPerBeat),
    );

    events.push({
      tick: startTick,
      priority: 2,
      bytes: Array.of(0x90 | ch, clampedPitch, velocity),
    });

    events.push({
      tick: endTick,
      priority: 1,
      bytes: Array.of(0x80 | ch, clampedPitch, 0x00),
    });
  }

  events.sort((a, b) => (a.tick !== b.tick ? a.tick - b.tick : a.priority - b.priority));

  const trackBytes: number[] = Array.of(0x00, ...buildAsciiMetaPayload(0x03, track.trackName));
  let lastTick = 0;

  for (const ev of events) {
    const delta = Math.max(0, ev.tick - lastTick);
    lastTick = ev.tick;
    trackBytes.push(...encodeVlq(delta), ...ev.bytes);
  }

  trackBytes.push(0x00, 0xff, 0x2f, 0x00);
  return Array.of(0x4d, 0x54, 0x72, 0x6b, ...writeUint32BE(trackBytes.length), ...trackBytes);
}

/**
 * Генерирует чистый Standard MIDI File (.mid) без лишних дорожек с точным темпом и одиночными подписями аккордов.
 */
export function buildMultiTrackMidiBlob(tracks: readonly MidiTrackInput[], bpm = 120): Uint8Array {
  const ticksPerBeat = 480;
  const formatType = tracks.length > 1 ? 1 : 0;

  const headerChunk = Array.of(
    0x4d,
    0x54,
    0x68,
    0x64,
    ...writeUint32BE(6),
    ...writeUint16BE(formatType),
    ...writeUint16BE(tracks.length),
    ...writeUint16BE(ticksPerBeat),
  );

  const allTrackChunks: number[] = [];
  tracks.forEach((tr, idx) => {
    allTrackChunks.push(...buildSingleTrackChunk(tr, bpm, ticksPerBeat, idx === 0));
  });

  return new Uint8Array(Array.of(...headerChunk, ...allTrackChunks));
}

/**
 * Генерирует однодорожечный Standard MIDI File (.mid) из массива распознанных нот.
 */
export function buildMidiBlobFromNotes(notes: readonly DetectedMidiNote[], bpm = 120): Uint8Array {
  return buildMultiTrackMidiBlob(
    Array.of({ trackName: 'Ukulele / Guitar', channel: 0, program: 24, notes }),
    bpm,
  );
}
