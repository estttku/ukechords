import { describe, expect, test } from 'bun:test';
import { Chord, Note, Scale } from '@tonaljs/tonal';
import { getStandardTunings } from '../utils/preset-toml';
import {
  getChromaAtFret,
  getChromaticRoots,
  getNoteAtFret,
  getNoteMidiCached,
} from './fretboard-math';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

const CORE_SCALE_INTERVALS: Record<string, readonly string[]> = {
  major: Array.of('1P', '2M', '3M', '4P', '5P', '6M', '7M'),
  minor: Array.of('1P', '2M', '3m', '4P', '5P', '6m', '7m'),
  'harmonic minor': Array.of('1P', '2M', '3m', '4P', '5P', '6m', '7M'),
  'melodic minor': Array.of('1P', '2M', '3m', '4P', '5P', '6M', '7M'),
  dorian: Array.of('1P', '2M', '3m', '4P', '5P', '6M', '7m'),
  phrygian: Array.of('1P', '2m', '3m', '4P', '5P', '6m', '7m'),
  lydian: Array.of('1P', '2M', '3M', '4A', '5P', '6M', '7M'),
  mixolydian: Array.of('1P', '2M', '3M', '4P', '5P', '6M', '7m'),
  'major pentatonic': Array.of('1P', '2M', '3M', '5P', '6M'),
  'minor pentatonic': Array.of('1P', '3m', '4P', '5P', '7m'),
  blues: Array.of('1P', '3m', '4P', '5d', '5P', '7m'),
};

const TUNING_CASES = Array.of(
  { id: 'high-g', strings: getStandardTunings()['high-g'] },
  { id: 'low-g', strings: getStandardTunings()['low-g'] },
  { id: 'baritone', strings: getStandardTunings().baritone },
  { id: 'd-tuning', strings: getStandardTunings()['d-tuning'] },
  {
    id: 'custom',
    strings: Array.of('F#4', 'D4', 'F#4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ],
  },
);

/**
 * Вычисляет все позиции нот гаммы на грифе (0..12 лад) для заданного строя.
 */
function collectScaleMarkersOnFretboard(
  root: string,
  scaleName: string,
  tuningStrings: readonly [string, string, string, string],
): Array<{ stringIndex: number; fret: number; chroma: number; degree: string }> {
  const scaleObj = Scale.get(`${root} ${scaleName}`);
  const chromaToDegree = new Map<number, string>();
  scaleObj.notes.forEach((n, idx) => {
    const ch = Note.chroma(n);
    if (ch !== undefined) {
      chromaToDegree.set(ch, scaleObj.intervals.at(idx) ?? '');
    }
  });

  const markers: Array<{ stringIndex: number; fret: number; chroma: number; degree: string }> = [];
  for (let s = 0; s < 4; s += 1) {
    const openNote = tuningStrings.at(s) ?? 'C4';
    for (let fret = 0; fret <= 12; fret += 1) {
      const ch = getChromaAtFret(openNote, fret);
      const deg = chromaToDegree.get(ch);
      if (deg !== undefined) {
        markers.push({ stringIndex: s, fret, chroma: ch, degree: deg });
      }
    }
  }
  return markers;
}

describe(`[${INSTRUMENT_HASH_PREFIX}scales] Гаммы, лады, интервальные формулы и ноты на грифе`, () => {
  test('Интервальные формулы 11 базовых ладов точны во всех 12 тональностях', () => {
    for (const rootObj of getChromaticRoots()) {
      for (const [scaleName, expectedIntervals] of Object.entries(CORE_SCALE_INTERVALS)) {
        const sc = Scale.get(`${rootObj.id} ${scaleName}`);
        expect(sc.empty).toBe(false);
        expect(sc.intervals).toEqual(Array.from(expectedIntervals));
        expect(sc.notes.length).toBe(expectedIntervals.length);

        // Первая нота гаммы всегда совпадает по высоте с тоникой
        const firstNote = sc.notes.at(0) ?? '';
        expect(Note.chroma(firstNote)).toBe(Note.chroma(rootObj.id));
      }
    }
  });

  test('Весь каталог гамм и ладов Tonal (Scale.names) возвращает непустой звукоряд', () => {
    const allNames = Scale.names();
    expect(allNames.length).toBeGreaterThan(80);

    for (const name of allNames) {
      const sc = Scale.get(`C ${name}`);
      expect(sc.empty).toBe(false);
      expect(sc.notes.length).toBeGreaterThanOrEqual(5);
    }
  });

  for (const tuning of TUNING_CASES) {
    test(`Строй "${tuning.id}": ноты C major и A blues на грифе (0..12) соответствуют гамме и октавной симметрии`, () => {
      const cMajorMarkers = collectScaleMarkersOnFretboard('C', 'major', tuning.strings);
      const cMajorChromas = new Set(Array.of(0, 2, 4, 5, 7, 9, 11));

      // Если открытая струна входит в C major — на ней 8 позиций (0..12 лад), иначе 7
      const expectedMarkersCount = tuning.strings.reduce(
        (acc, openNote) => acc + (cMajorChromas.has(getChromaAtFret(openNote, 0)) ? 8 : 7),
        0,
      );
      expect(cMajorMarkers.length).toBe(expectedMarkersCount);

      for (const m of cMajorMarkers) {
        expect(cMajorChromas.has(m.chroma)).toBe(true);
        if (m.chroma === 0) {
          expect(m.degree).toBe('1P');
        }
      }

      // Проверка октавной симметрии: 0-й и 12-й лады на каждой струне дают идентичную ноту
      for (let s = 0; s < 4; s += 1) {
        const openNote = tuning.strings.at(s) ?? 'C4';
        const fret0 = Note.pitchClass(getNoteAtFret(openNote, 0, false));
        const fret12 = Note.pitchClass(getNoteAtFret(openNote, 12, false));
        expect(fret12).toBe(fret0);
        expect(getNoteMidiCached(openNote) + 12).toBe(
          getNoteMidiCached(getNoteAtFret(openNote, 12, false)),
        );
      }

      // Блюзовая гамма A blues (6 нот: A, C, D, D#, E, G) -> на 4 струнах 0..12 лад даёт 24..28 позиций
      const aBluesMarkers = collectScaleMarkersOnFretboard('A', 'blues', tuning.strings);
      const aBluesChromas = new Set(Array.of(9, 0, 2, 3, 4, 7));
      expect(aBluesMarkers.length).toBeGreaterThanOrEqual(24);
      for (const m of aBluesMarkers) {
        expect(aBluesChromas.has(m.chroma)).toBe(true);
      }
    });
  }

  test('Наложение аккорда (Chord Overlay) выделяет только аккордовые ступени внутри гаммы', () => {
    const cMajorNotes = Scale.get('C major').notes;
    const am7Notes = Chord.get('Am7').notes;

    const scaleChromas = new Set(
      cMajorNotes.map((n) => Note.chroma(n)).filter((c): c is number => c !== undefined),
    );
    const chordChromas = new Set(
      am7Notes.map((n) => Note.chroma(n)).filter((c): c is number => c !== undefined),
    );

    // Все ноты Am7 (A, C, E, G) обязаны входить в C major
    expect(chordChromas.size).toBe(4);
    for (const ch of chordChromas) {
      expect(scaleChromas.has(ch)).toBe(true);
    }
  });
});
