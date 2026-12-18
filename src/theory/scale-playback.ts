import { Chord, Interval, Note, Scale } from '@tonaljs/tonal';
import { getNoteAtFret, getNoteMidiCached } from './fretboard-math';

export interface FretboardNoteStep {
  stringIndex: number;
  fret: number;
  midi: number;
  chroma: number;
}

export interface CustomScaleInput {
  intervals: readonly string[];
}

/**
 * Разбирает строку интервалов или полутонов (например, "1P 2M 3m 4P 5P 6M 7m" или "0 2 3 5 7 9 10") в валидные интервалы Tonal.
 */
export function parseCustomScaleTokens(rawInput: string): string[] {
  const tokens = rawInput
    .replace(/[|,;/]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((tok) => tok.length > 0);

  if (tokens.length === 0) return [];

  const result: string[] = [];
  const seenSemitones = new Set<number>();

  for (const tok of tokens) {
    let intervalName: string | null = null;
    if (/^\d+$/.test(tok)) {
      const semi = Number.parseInt(tok, 10);
      if (semi >= 0 && semi <= 24) {
        intervalName = Interval.fromSemitones(semi);
      }
    } else {
      const semi = Interval.semitones(tok);
      if (semi !== undefined && semi >= 0 && semi <= 24) {
        intervalName = tok;
      }
    }

    if (!intervalName) return [];
    const semiVal = Interval.semitones(intervalName);
    if (semiVal === undefined || seenSemitones.has(semiVal)) continue;
    seenSemitones.add(semiVal);
    result.push(intervalName);
  }

  // Гарантируем наличие тоники 1P в начале звукоряда
  if (!seenSemitones.has(0)) {
    result.unshift('1P');
  }

  return result.sort((a, b) => (Interval.semitones(a) ?? 0) - (Interval.semitones(b) ?? 0));
}

/**
 * Вычисляет ноты и интервалы стандартной, пользовательской гаммы или арпеджио.
 */
export function resolveScaleOrArpeggioNotes(params: {
  mode: 'scale' | 'arpeggio';
  root: string;
  scaleName: string;
  arpType: string;
  customScale?: CustomScaleInput;
}): { notes: string[]; intervals: string[] } {
  if (params.mode === 'arpeggio') {
    const chordSym = params.arpType === 'maj' ? params.root : `${params.root}${params.arpType}`;
    const chordData = Chord.get(chordSym);
    return {
      notes: chordData.notes,
      intervals: chordData.intervals,
    };
  }

  if (params.customScale) {
    const preferFlats = params.root.includes('b') || params.root === 'F';
    const notes = params.customScale.intervals.map((iv) => {
      const transposed = Note.transpose(`${params.root}4`, iv);
      const pc = Note.pitchClass(transposed);
      if (pc) return pc;
      const midi = Note.midi(transposed) ?? 60;
      return Note.pitchClass(preferFlats ? Note.fromMidi(midi) : Note.fromMidiSharps(midi));
    });
    return {
      notes,
      intervals: Array.from(params.customScale.intervals),
    };
  }

  const scaleData = Scale.get(`${params.root} ${params.scaleName}`);
  return {
    notes: scaleData.notes,
    intervals: scaleData.intervals,
  };
}

/**
 * Строит аппликатурную дорожку гаммы/арпеджио внутри одного бокса [minFret..maxFret] снизу вверх по высоте нот.
 */
function buildSingleBoxAscendingPath(
  allowedChromas: ReadonlySet<number>,
  tuningStrings: readonly [string, string, string, string],
  minFret: number,
  maxFret: number,
): FretboardNoteStep[] {
  const candidates: FretboardNoteStep[] = [];

  for (let s = 0; s < 4; s += 1) {
    const openNote = tuningStrings[s] ?? 'C4';
    const openMidi = getNoteMidiCached(openNote);
    for (let fret = minFret; fret <= maxFret; fret += 1) {
      const midi = openMidi + fret;
      const chroma = ((midi % 12) + 12) % 12;
      if (allowedChromas.has(chroma)) {
        candidates.push({ stringIndex: s, fret, midi, chroma });
      }
    }
  }

  // Сортируем по возрастанию MIDI-высоты; при одинаковой высоте (re-entrant High-G) предпочитаем более нижнюю по номеру струну (3 -> 2 -> 1 -> 0)
  candidates.sort((a, b) => {
    if (a.midi !== b.midi) return a.midi - b.midi;
    if (a.fret !== b.fret) return a.fret - b.fret;
    return b.stringIndex - a.stringIndex;
  });

  // Исключаем дублирование унисона на соседних струнах внутри одного бокса
  const deduped: FretboardNoteStep[] = [];
  for (const item of candidates) {
    const last = deduped.at(-1);
    if (last && last.midi === item.midi) {
      continue;
    }
    deduped.push(item);
  }

  return deduped;
}

/**
 * Возвращает границы бокса [min, max] для заданного лада (используется в режиме 0–15).
 */
export function resolveBoxRangeForFret(fret: number): { min: number; max: number } {
  if (fret <= 4) return { min: 0, max: 4 };
  if (fret <= 8) return { min: 5, max: 8 };
  return { min: 9, max: 15 };
}

/**
 * Возвращает упорядоченный список сегментов (шагов по боксам) для плавного проигрывания с возможностью смены бокса на границе любой позиции.
 */
export function buildFretboardPlaybackSegments(params: {
  boxId: string;
  minFret: number;
  maxFret: number;
  allowedChromas: ReadonlySet<number>;
  tuningStrings: readonly [string, string, string, string];
  direction: 'alt' | 'up' | 'down';
}): FretboardNoteStep[][] {
  if (params.allowedChromas.size === 0) return [];

  if (params.boxId !== 'all') {
    const asc = buildSingleBoxAscendingPath(
      params.allowedChromas,
      params.tuningStrings,
      params.minFret,
      params.maxFret,
    );
    if (asc.length === 0) return [];
    if (params.direction === 'up') return Array.of(asc);
    const desc = [...asc].reverse();
    if (params.direction === 'down') return Array.of(desc);
    return Array.of(asc, desc);
  }

  const boxRanges = Array.of({ min: 0, max: 4 }, { min: 5, max: 8 }, { min: 9, max: 15 });

  const ascBoxes = boxRanges
    .map((r) =>
      buildSingleBoxAscendingPath(params.allowedChromas, params.tuningStrings, r.min, r.max),
    )
    .filter((path) => path.length > 0);

  if (ascBoxes.length === 0) return [];
  if (params.direction === 'up') return ascBoxes;

  const descBoxes = [...ascBoxes].reverse().map((path) => [...path].reverse());
  if (params.direction === 'down') return descBoxes;

  return Array.of(...ascBoxes, ...descBoxes);
}

/**
 * Формирует единую последовательность шагов по грифу:
 * для отдельного бокса — внутри него; для диапазона 0–12 — последовательный проход по боксам 1 -> 2 -> 3 с плавным возвратом 3 -> 2 -> 1.
 */
export function buildFretboardPlaybackSequence(params: {
  boxId: string;
  minFret: number;
  maxFret: number;
  allowedChromas: ReadonlySet<number>;
  tuningStrings: readonly [string, string, string, string];
  direction: 'alt' | 'up' | 'down';
}): FretboardNoteStep[] {
  const segments = buildFretboardPlaybackSegments(params);
  const flat: FretboardNoteStep[] = [];

  for (const seg of segments) {
    for (const step of seg) {
      const prev = flat.at(-1);
      if (prev && prev.stringIndex === step.stringIndex && prev.fret === step.fret) {
        continue;
      }
      flat.push(step);
    }
  }

  return flat;
}

/**
 * Возвращает имя ноты с октавой для шага проигрывания.
 */
export function formatPlaybackStepNote(
  step: FretboardNoteStep,
  tuningStrings: readonly [string, string, string, string],
  preferFlats = false,
): string {
  const openNote = tuningStrings[step.stringIndex] ?? 'C4';
  return getNoteAtFret(openNote, step.fret, preferFlats);
}
