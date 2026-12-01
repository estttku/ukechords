import { Chord, Note } from '@tonaljs/tonal';
import { getNoteAtFret, getNoteMidiCached } from './fretboard-math';

/**
 * Определяет возможные названия аккордов по массиву ладов (-1 означает заглушенную струну).
 */
export function detectChordsFromFrets(
  frets: readonly [number, number, number, number],
  tuningStrings: readonly [string, string, string, string],
): string[] {
  const soundingNotes: Array<{ name: string; midi: number }> = [];

  for (let i = 0; i < 4; i += 1) {
    const fret = frets[i] ?? -1;
    const openNote = tuningStrings[i] ?? 'C4';
    if (fret >= 0) {
      const fullNote = getNoteAtFret(openNote, fret, false);
      const pitchClass = Note.pitchClass(fullNote);
      const midi = getNoteMidiCached(openNote) + fret;
      if (pitchClass) {
        soundingNotes.push({ name: pitchClass, midi });
      }
    }
  }

  if (soundingNotes.length < 2) {
    return [];
  }

  // Сортируем от самой низкой ноты по высоте звука, чтобы корректно определить бас
  soundingNotes.sort((a, b) => a.midi - b.midi);
  const uniquePitchClasses: string[] = [];
  for (const item of soundingNotes) {
    if (!uniquePitchClasses.includes(item.name)) {
      uniquePitchClasses.push(item.name);
    }
  }

  const detected = Chord.detect(uniquePitchClasses);
  if (detected.length === 0) {
    return [];
  }

  const lowestNote = soundingNotes.at(0)?.name ?? '';

  // Приоритизируем аккорды без слэш-баса и с тоникой, совпадающей с самой низкой нотой
  return [...detected].sort((a, b) => {
    const aHasSlash = a.includes('/') ? 1 : 0;
    const bHasSlash = b.includes('/') ? 1 : 0;
    if (aHasSlash !== bHasSlash) {
      return aHasSlash - bHasSlash;
    }
    const aStartsWithBass = a.startsWith(lowestNote) ? 0 : 1;
    const bStartsWithBass = b.startsWith(lowestNote) ? 0 : 1;
    return aStartsWithBass - bStartsWithBass;
  });
}
