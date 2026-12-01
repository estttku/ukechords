import { Note } from '@tonaljs/tonal';

const noteMidiCache = new Map<string, number>();

/**
 * Возвращает MIDI-номер ноты (например, A4 -> 69) с кэшированием результата.
 */
export function getNoteMidiCached(noteName: string): number {
  const cached = noteMidiCache.get(noteName);
  if (cached !== undefined) {
    return cached;
  }
  const midi = Note.midi(noteName) ?? 60;
  noteMidiCache.set(noteName, midi);
  return midi;
}

/**
 * Переводит MIDI-номер в частоту в Герцах (A4 = 440 Гц).
 */
export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/**
 * Вычисляет высоту ноты (chroma 0..11) на заданной струне и ладу.
 */
export function getChromaAtFret(openStringNote: string, fret: number): number {
  const openMidi = getNoteMidiCached(openStringNote);
  return (((openMidi + fret) % 12) + 12) % 12;
}

/**
 * Возвращает имя ноты с октавой (например, "C#4") для струны и лада.
 */
export function getNoteAtFret(openStringNote: string, fret: number, preferFlats = false): string {
  const openMidi = getNoteMidiCached(openStringNote);
  const targetMidi = openMidi + fret;
  return preferFlats ? Note.fromMidi(targetMidi) : Note.fromMidiSharps(targetMidi);
}

/**
 * Возвращает список всех 12 хроматических тоник для UI-переключателей.
 */
export function getChromaticRoots(): ReadonlyArray<{
  id: string;
  sharp: string;
  flat: string | null;
}> {
  return Array.of(
    { id: 'C', sharp: 'C', flat: null },
    { id: 'C#', sharp: 'C#', flat: 'Db' },
    { id: 'D', sharp: 'D', flat: null },
    { id: 'D#', sharp: 'D#', flat: 'Eb' },
    { id: 'E', sharp: 'E', flat: null },
    { id: 'F', sharp: 'F', flat: null },
    { id: 'F#', sharp: 'F#', flat: 'Gb' },
    { id: 'G', sharp: 'G', flat: null },
    { id: 'G#', sharp: 'G#', flat: 'Ab' },
    { id: 'A', sharp: 'A', flat: null },
    { id: 'A#', sharp: 'A#', flat: 'Bb' },
    { id: 'B', sharp: 'B', flat: null },
  );
}
