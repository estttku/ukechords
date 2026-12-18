import { getStandardTunings } from '../utils/preset-toml';
import { getChromaAtFret } from './fretboard-math';

export interface InstrumentTuningCase {
  instrumentId: 'ukulele';
  hashPrefix: 'ukulele-';
  id: string;
  strings: readonly [string, string, string, string];
  isStandardIntervalProfile: boolean;
}

/**
 * Возвращает набор всех строёв укулеле (стандартные + пользовательский) для параметризованных тестов.
 */
export function getUkuleleTuningCases(): readonly InstrumentTuningCase[] {
  const std = getStandardTunings();
  return Array.of(
    {
      instrumentId: 'ukulele',
      hashPrefix: 'ukulele-',
      id: 'high-g',
      strings: std['high-g'],
      isStandardIntervalProfile: true,
    },
    {
      instrumentId: 'ukulele',
      hashPrefix: 'ukulele-',
      id: 'low-g',
      strings: std['low-g'],
      isStandardIntervalProfile: true,
    },
    {
      instrumentId: 'ukulele',
      hashPrefix: 'ukulele-',
      id: 'baritone',
      strings: std.baritone,
      isStandardIntervalProfile: true,
    },
    {
      instrumentId: 'ukulele',
      hashPrefix: 'ukulele-',
      id: 'd-tuning',
      strings: std['d-tuning'],
      isStandardIntervalProfile: true,
    },
    {
      instrumentId: 'ukulele',
      hashPrefix: 'ukulele-',
      id: 'custom-open-d',
      strings: Array.of('F#4', 'D4', 'F#4', 'A4') as unknown as readonly [
        string,
        string,
        string,
        string,
      ],
      isStandardIntervalProfile: false,
    },
  );
}

/**
 * Собирает множество хроматических классов (0..11), фактически звучащих в заданной аппликатуре.
 */
export function collectSoundingChromas(
  frets: readonly number[],
  strings: readonly string[],
): Set<number> {
  const result = new Set<number>();
  for (let i = 0; i < strings.length; i += 1) {
    const fret = frets.at(i) ?? -1;
    const openNote = strings.at(i);
    if (fret >= 0 && openNote) {
      result.add(getChromaAtFret(openNote, fret));
    }
  }
  return result;
}
