import { Chord, Note } from '@tonaljs/tonal';
import { getNoteAtFret, getNoteMidiCached } from './fretboard-math';

export interface PhantomChordCandidate {
  symbol: string;
  omissionType: 'no-root' | 'no-fifth' | 'no-third' | 're-entrant';
  omittedNote: string;
}

export interface DetailedChordDetection {
  exactMatches: string[];
  ukuleleVariants: PhantomChordCandidate[];
}

const CHROMATIC_ROOTS_SHARP = Array.of(
  'C',
  'C#',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
);

const ALLOWED_UKULELE_SUFFIXES = new Set(
  Array.of('', 'm', '7', 'maj7', 'm7', '6', 'm6', '9', 'maj9', '7b9', 'sus2', 'sus4'),
);

/**
 * Приводит внутреннюю нотацию Tonal (CM, AM/C#) к общепринятому стандарту (C, A/C#), сохраняя maj7/maj9.
 */
function formatCleanChordSymbol(rawSymbol: string): string {
  const parts = rawSymbol.split('/');
  const base = parts.at(0) ?? rawSymbol;
  const bass = parts.at(1);
  const cleanBase = base.replace(/^([A-G][#b]?)M$/, '$1');
  return bass ? `${cleanBase}/${bass}` : cleanBase;
}

/**
 * Извлекает уникальные классы высот, отсортированные от самой низкой звучащей ноты вверх.
 */
function extractSortedUniquePitchClasses(
  frets: readonly [number, number, number, number],
  tuningStrings: readonly [string, string, string, string],
): { uniquePitchClasses: string[]; lowestNote: string } {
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
    return { uniquePitchClasses: [], lowestNote: '' };
  }

  soundingNotes.sort((a, b) => a.midi - b.midi);
  const uniquePitchClasses: string[] = [];
  for (const item of soundingNotes) {
    if (!uniquePitchClasses.includes(item.name)) {
      uniquePitchClasses.push(item.name);
    }
  }

  return {
    uniquePitchClasses,
    lowestNote: soundingNotes.at(0)?.name ?? '',
  };
}

/**
 * Системно определяет как прямые совпадения аккордов, так и укулеле-варианты с опущенной тоникой или квинтой.
 */
export function detectUkuleleChordsDetailed(
  frets: readonly [number, number, number, number],
  tuningStrings: readonly [string, string, string, string],
): DetailedChordDetection {
  const { uniquePitchClasses, lowestNote } = extractSortedUniquePitchClasses(frets, tuningStrings);
  if (uniquePitchClasses.length < 2) {
    return { exactMatches: [], ukuleleVariants: [] };
  }

  const rawDetected = Chord.detect(uniquePitchClasses).map(formatCleanChordSymbol);
  const exactMatches = Array.from(new Set(rawDetected)).sort((a, b) => {
    const aHasSlash = a.includes('/') ? 1 : 0;
    const bHasSlash = b.includes('/') ? 1 : 0;
    if (aHasSlash !== bHasSlash) {
      return aHasSlash - bHasSlash;
    }
    const aStartsWithBass = a.startsWith(lowestNote) ? 0 : 1;
    const bStartsWithBass = b.startsWith(lowestNote) ? 0 : 1;
    return aStartsWithBass - bStartsWithBass;
  });

  const rawPrimary = exactMatches.at(0) ?? '';
  const primaryExact = rawPrimary.split('/').at(0) ?? rawPrimary;
  const presentChromas = new Set(
    uniquePitchClasses.map((pc) => Note.chroma(pc)).filter((ch): ch is number => ch !== undefined),
  );

  // Если аккорд уже является чистым мажорным или минорным трезвучием (даже если в High-G басом стала терция или квинта, как A (2,1,0,0) -> AM/C#), фантомные септаккорды не нужны
  const plainTriadMatch = exactMatches.find((sym) => {
    const baseSym = sym.split('/').at(0) ?? sym;
    const p = Chord.get(baseSym);
    return !p.empty && (p.quality === 'Major' || p.quality === 'Minor') && p.notes.length === 3;
  });

  if (plainTriadMatch) {
    const cleanTriad = plainTriadMatch.split('/').at(0) ?? plainTriadMatch;
    if (!exactMatches.includes(cleanTriad)) {
      exactMatches.unshift(cleanTriad);
    }
  }

  const ukuleleVariants: PhantomChordCandidate[] = [];
  const seenCandidates = new Set<string>();

  // Шаг 1: Для полных 4-звучий учитываем re-entrant строй (например, (0,0,0,0) -> C6 / Am7, (0,2,0,2) -> Em7 / G6)
  if (presentChromas.size >= 3 && !plainTriadMatch) {
    for (const rawSym of exactMatches) {
      const baseSym = rawSym.split('/').at(0) ?? rawSym;
      if (seenCandidates.has(baseSym)) continue;
      const parsed = Chord.get(baseSym);
      if (parsed.empty || !parsed.tonic) continue;
      const suffix = baseSym.slice(parsed.tonic.length);
      if (!ALLOWED_UKULELE_SUFFIXES.has(suffix)) continue;

      seenCandidates.add(baseSym);
      ukuleleVariants.push({
        symbol: baseSym,
        omissionType: 're-entrant',
        omittedNote: '',
      });
    }
  }

  // Шаг 2: Системный поиск неполных аппликатур с подстановкой фантомной ноты (без тоники, без квинты, без терции)
  if (presentChromas.size >= 3 && !plainTriadMatch) {
    for (const phantomNote of CHROMATIC_ROOTS_SHARP) {
      const phantomChroma = Note.chroma(phantomNote);
      if (phantomChroma === undefined || presentChromas.has(phantomChroma)) continue;

      const fullPool = Array.of(...uniquePitchClasses, phantomNote);

      // Проверяем каждую возможную тонику (из реальных нот или фантомную) в качестве баса, чтобы Tonal выдал чистый аккорд без слэша
      for (const candidateBass of fullPool) {
        const orderedNotes = Array.of(
          candidateBass,
          ...fullPool.filter((n) => n !== candidateBass),
        );
        const inferred = Chord.detect(orderedNotes);

        for (const rawItem of inferred) {
          const candidateRaw = formatCleanChordSymbol(rawItem);
          if (candidateRaw.includes('/')) continue;
          const parsed = Chord.get(candidateRaw);
          if (parsed.empty || !parsed.tonic) continue;

          const rootChroma = Note.chroma(parsed.tonic);
          if (rootChroma === undefined) continue;

          const suffix = candidateRaw.slice(parsed.tonic.length);
          if (!ALLOWED_UKULELE_SUFFIXES.has(suffix)) continue;
          if (candidateRaw === primaryExact || seenCandidates.has(candidateRaw)) continue;

          const requiredChromas = parsed.notes
            .map((n) => Note.chroma(n))
            .filter((ch): ch is number => ch !== undefined);

          const missingChromas = requiredChromas.filter((ch) => !presentChromas.has(ch));
          if (missingChromas.length !== 1 || missingChromas.at(0) !== phantomChroma) continue;

          // Вариант А: опущена тоника (например, [2,0,2,0] -> D7 без тоники D)
          if (phantomChroma === rootChroma) {
            seenCandidates.add(candidateRaw);
            ukuleleVariants.push({
              symbol: candidateRaw,
              omissionType: 'no-root',
              omittedNote: parsed.tonic,
            });
            continue;
          }

          // Вариант Б: опущена чистая квинта 5P (например, [2,0,2,0] -> Am6 без квинты E, [2,1,2,0] -> A6 без E)
          const fifthIndex = parsed.intervals.indexOf('5P');
          const fifthNote = fifthIndex >= 0 ? parsed.notes.at(fifthIndex) : undefined;
          const fifthChroma = fifthNote ? Note.chroma(fifthNote) : undefined;
          if (fifthChroma !== undefined && phantomChroma === fifthChroma) {
            seenCandidates.add(candidateRaw);
            ukuleleVariants.push({
              symbol: candidateRaw,
              omissionType: 'no-fifth',
              omittedNote: Note.pitchClass(fifthNote ?? ''),
            });
            continue;
          }

          // Вариант В: опущена терция в доминантсептаккорде/нонаккорде (например, [0,2,1,0] -> G9 без терции B)
          if (suffix === '7' || suffix === '9') {
            const thirdIndex = parsed.intervals.findIndex((iv) => iv === '3M' || iv === '3m');
            const thirdNote = thirdIndex >= 0 ? parsed.notes.at(thirdIndex) : undefined;
            const thirdChroma = thirdNote ? Note.chroma(thirdNote) : undefined;
            if (thirdChroma !== undefined && phantomChroma === thirdChroma) {
              seenCandidates.add(candidateRaw);
              ukuleleVariants.push({
                symbol: candidateRaw,
                omissionType: 'no-third',
                omittedNote: Note.pitchClass(thirdNote ?? ''),
              });
            }
          }
        }
      }
    }
  }

  // Приоритизируем самые ходовые укулеле-аккорды
  const priorityOrder = Array.of(
    '7',
    'm6',
    '6',
    'maj7',
    'm7',
    'sus2',
    'sus4',
    '9',
    'maj9',
    '7b9',
    'm',
    '',
  );
  ukuleleVariants.sort((a, b) => {
    const sufA = a.symbol.replace(/^[A-G][#b]?/, '');
    const sufB = b.symbol.replace(/^[A-G][#b]?/, '');
    const idxA = priorityOrder.indexOf(sufA);
    const idxB = priorityOrder.indexOf(sufB);
    return (idxA < 0 ? 99 : idxA) - (idxB < 0 ? 99 : idxB);
  });

  return {
    exactMatches,
    ukuleleVariants: ukuleleVariants.slice(0, 6),
  };
}

/**
 * Определяет возможные названия аккордов по массиву ладов (-1 означает заглушенную струну).
 */
export function detectChordsFromFrets(
  frets: readonly [number, number, number, number],
  tuningStrings: readonly [string, string, string, string],
): string[] {
  return detectUkuleleChordsDetailed(frets, tuningStrings).exactMatches;
}
