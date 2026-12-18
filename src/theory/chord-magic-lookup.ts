import { Note } from '@tonaljs/tonal';
import {
  buildMagicChordInstance,
  CHORD_MAGIC_PATTERNS,
  type MagicPatternDefinition,
} from './chord-magic-data';
import { getChromaAtFret } from './fretboard-math';

export interface MagicChordMatch {
  pattern: MagicPatternDefinition;
  shiftFrets: number;
  symbol: string;
  anchorFret: number;
  voicing: ReturnType<typeof buildMagicChordInstance>['voicing'];
}

/**
 * Находит все позиции подвижных форм Chord Magic для заданной тоники и типа аккорда.
 */
export function findMagicShapesForChord(
  root: string,
  quality: MagicPatternDefinition['quality'],
  tuningStrings: readonly [string, string, string, string],
  maxShift = 10,
): MagicChordMatch[] {
  const targetChroma = Note.chroma(root);
  if (targetChroma === undefined) {
    return [];
  }

  const matches: MagicChordMatch[] = [];
  const matchingPatterns = CHORD_MAGIC_PATTERNS.filter((p) => p.quality === quality);

  for (const pattern of matchingPatterns) {
    const openAnchor = tuningStrings[pattern.anchorStringIndex] ?? 'G4';
    const baseRelFret = pattern.relativeFrets[pattern.anchorStringIndex] ?? 0;

    for (let shift = 0; shift <= maxShift; shift += 1) {
      const anchorFret = baseRelFret + shift;
      if (getChromaAtFret(openAnchor, anchorFret) !== targetChroma) {
        continue;
      }
      const instance = buildMagicChordInstance(pattern, shift, tuningStrings);
      matches.push({
        pattern,
        shiftFrets: shift,
        symbol: `${root}${quality === 'maj' ? '' : quality}`,
        anchorFret: instance.anchorFret,
        voicing: instance.voicing,
      });
    }
  }

  return matches.sort((a, b) => {
    if (a.anchorFret !== b.anchorFret) {
      return a.anchorFret - b.anchorFret;
    }
    const maxA = Math.max(...a.voicing.frets);
    const maxB = Math.max(...b.voicing.frets);
    return maxA - maxB;
  });
}
