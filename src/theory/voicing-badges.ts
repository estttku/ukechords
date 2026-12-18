import { Chord, Note } from '@tonaljs/tonal';
import { getChromaAtFret, getNoteMidiCached } from './fretboard-math';

export interface VoicingBadge {
  key: 'no-root' | 'no-fifth' | 'inversion';
  tone: 'orange' | 'purple' | 'cyan';
}

/**
 * Вычисляет бейджи пропуска тоники/квинты и обращения по фактическим нотам аппликатуры.
 */
export function inspectVoicingBadges(
  chordSymbol: string,
  frets: readonly [number, number, number, number],
  tuningStrings: readonly [string, string, string, string],
): VoicingBadge[] {
  const baseSymbol = chordSymbol.split('/').at(0) ?? chordSymbol;
  const parsed = Chord.get(baseSymbol);
  if (parsed.empty || !parsed.tonic) {
    return [];
  }

  const rootChroma = Note.chroma(parsed.tonic);
  if (rootChroma === undefined) {
    return [];
  }

  const fifthIdx = parsed.intervals.indexOf('5P');
  const fifthNote = fifthIdx >= 0 ? parsed.notes.at(fifthIdx) : undefined;
  const fifthChroma = fifthNote ? Note.chroma(fifthNote) : undefined;

  const presentChromas = new Set<number>();
  let lowestMidi = Number.POSITIVE_INFINITY;
  let lowestChroma: number | null = null;

  for (let i = 0; i < 4; i += 1) {
    const fret = frets[i] ?? -1;
    if (fret < 0) continue;

    const openNote = tuningStrings[i] ?? 'C4';
    const chroma = getChromaAtFret(openNote, fret);
    const midi = getNoteMidiCached(openNote) + fret;
    presentChromas.add(chroma);

    if (midi < lowestMidi) {
      lowestMidi = midi;
      lowestChroma = chroma;
    }
  }

  const badges: VoicingBadge[] = [];

  if (!presentChromas.has(rootChroma)) {
    badges.push({ key: 'no-root', tone: 'orange' });
  }
  if (fifthChroma !== undefined && !presentChromas.has(fifthChroma)) {
    badges.push({ key: 'no-fifth', tone: 'purple' });
  }
  if (lowestChroma !== null && presentChromas.has(rootChroma) && lowestChroma !== rootChroma) {
    badges.push({ key: 'inversion', tone: 'cyan' });
  }

  return badges;
}
