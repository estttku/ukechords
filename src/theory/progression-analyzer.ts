import { Chord, Key, Note } from '@tonaljs/tonal';
import type {
  AnalyzedChordItem,
  ChordVoicing,
  HarmonicFunction,
  ProgressionAnalysisResult,
} from '../types/music';
import { generateChordVoicings } from './chord-generator';

const MAJOR_TONICS = Array.of('C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db');
const MINOR_TONICS = Array.of('A', 'E', 'B', 'F#', 'C#', 'G#', 'D', 'G', 'C', 'F', 'Bb', 'Eb');

/**
 * Разбивает пользовательский ввод прогрессии на очищенные символы аккордов.
 */
export function tokenizeProgression(rawInput: string): string[] {
  return rawInput
    .replace(/[|,;/]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);
}

/**
 * Определяет наиболее вероятную тональность прогрессии по диатоническим совпадениям и каденциям.
 */
function detectProgressionKey(chordSymbols: string[]): {
  tonic: string;
  mode: 'major' | 'minor';
  confidence: number;
} {
  let bestTonic = 'C';
  let bestMode: 'major' | 'minor' = 'major';
  let bestScore = -1;
  let secondBestScore = 0;

  const parsedChords = chordSymbols.map((sym) => Chord.get(sym));
  const firstChroma = parsedChords.at(0)?.tonic
    ? Note.chroma(parsedChords.at(0)?.tonic ?? '')
    : null;
  const lastChroma = parsedChords.at(-1)?.tonic
    ? Note.chroma(parsedChords.at(-1)?.tonic ?? '')
    : null;

  for (const tonic of MAJOR_TONICS) {
    const keyInfo = Key.majorKey(tonic);
    const scaleChromas = new Set(keyInfo.scale.map((n) => Note.chroma(n)));
    const tonicChroma = Note.chroma(tonic);
    let score = 0;

    for (const ch of parsedChords) {
      if (ch.empty || !ch.tonic) continue;
      const chChroma = Note.chroma(ch.tonic);
      if (scaleChromas.has(chChroma)) score += 3;
      if (chChroma === tonicChroma) score += 2;
    }
    if (firstChroma === tonicChroma) score += 3;
    if (lastChroma === tonicChroma) score += 4;

    if (score > bestScore) {
      secondBestScore = bestScore;
      bestScore = score;
      bestTonic = tonic;
      bestMode = 'major';
    }
  }

  for (const tonic of MINOR_TONICS) {
    const keyInfo = Key.minorKey(tonic);
    const scaleChromas = new Set(keyInfo.natural.scale.map((n) => Note.chroma(n)));
    const tonicChroma = Note.chroma(tonic);
    let score = 0;

    for (const ch of parsedChords) {
      if (ch.empty || !ch.tonic) continue;
      const chChroma = Note.chroma(ch.tonic);
      if (scaleChromas.has(chChroma)) score += 3;
      if (chChroma === tonicChroma) score += 2;
    }
    if (firstChroma === tonicChroma) score += 3;
    if (lastChroma === tonicChroma) score += 4;

    if (score > bestScore) {
      secondBestScore = bestScore;
      bestScore = score;
      bestTonic = tonic;
      bestMode = 'minor';
    }
  }

  const maxPossible = Math.max(1, chordSymbols.length * 4 + 7);
  const spreadBonus = bestScore > secondBestScore ? 10 : 0;
  const confidence = Math.min(99, Math.round((bestScore / maxPossible) * 90 + spreadBonus));

  return { tonic: bestTonic, mode: bestMode, confidence };
}

/**
 * Выбирает оптимальную последовательность аппликатур с минимальным смещением пальцев (Voice Leading).
 */
function optimizeVoiceLeading(voicingLists: ChordVoicing[][]): Array<ChordVoicing | null> {
  const chosen: Array<ChordVoicing | null> = [];
  let prevVoicing: ChordVoicing | null = null;

  for (const list of voicingLists) {
    if (list.length === 0) {
      chosen.push(null);
      continue;
    }
    if (!prevVoicing) {
      const first = list.at(0) ?? null;
      chosen.push(first);
      prevVoicing = first;
      continue;
    }

    let bestCandidate = list.at(0) ?? null;
    let bestCost = Number.POSITIVE_INFINITY;

    for (const candidate of list) {
      let movement = 0;
      for (let s = 0; s < 4; s += 1) {
        const fPrev = prevVoicing.frets[s] ?? 0;
        const fCurr = candidate.frets[s] ?? 0;
        movement += Math.abs(fPrev - fCurr);
      }
      // Комбинируем плавность перехода (70%) и исходный рейтинг удобства (30%)
      const totalCost = movement * 8 - candidate.score * 0.3;
      if (totalCost < bestCost) {
        bestCost = totalCost;
        bestCandidate = candidate;
      }
    }

    chosen.push(bestCandidate);
    prevVoicing = bestCandidate;
  }

  return chosen;
}

/**
 * Выполняет полный гармонический разбор цепочки аккордов с пересчётом энгармонизма и голосоведения.
 */
export function analyzeChordProgression(
  rawInput: string,
  tuningStrings: readonly [string, string, string, string],
): ProgressionAnalysisResult {
  const tokens = tokenizeProgression(rawInput);
  if (tokens.length === 0) {
    return {
      detectedKey: 'C major',
      keyConfidence: 0,
      chords: [],
      timestamp: Date.now(),
    };
  }

  const { tonic, mode, confidence } = detectProgressionKey(tokens);
  const scaleNotes =
    mode === 'major' ? Key.majorKey(tonic).scale : Key.minorKey(tonic).natural.scale;
  const romanSet =
    mode === 'major' ? Key.majorKey(tonic).chords : Key.minorKey(tonic).natural.chords;

  const preferFlatsInKey =
    tonic.includes('b') ||
    tonic === 'F' ||
    (mode === 'minor' && Array.of('D', 'G', 'C', 'F').includes(tonic));

  const rawAnalysis = tokens.map((token) => {
    const baseToken = token.split('/').at(0) ?? token;
    const slashBass = token.split('/').at(1) ?? null;
    const parsed = Chord.get(baseToken);
    if (parsed.empty || !parsed.tonic) {
      return {
        originalInput: token,
        normalizedSymbol: token,
        wasRespelled: false,
        respellReasonKey: null,
        romanNumeral: '?',
        harmonicFunction: 'Unknown' as HarmonicFunction,
        notes: [] as string[],
        soloScales: [] as string[],
        allVoicings: [] as ChordVoicing[],
      };
    }

    const chordChroma = Note.chroma(parsed.tonic);
    const matchingScaleIdx = scaleNotes.findIndex((n) => Note.chroma(n) === chordChroma);
    let correctedTonic = parsed.tonic;
    let wasRespelled = false;
    let respellReasonKey: string | null = null;

    if (matchingScaleIdx >= 0) {
      const diatonicNote = scaleNotes.at(matchingScaleIdx) ?? parsed.tonic;
      if (diatonicNote !== parsed.tonic) {
        correctedTonic = diatonicNote;
        wasRespelled = true;
        respellReasonKey = diatonicNote.includes('b')
          ? 'respell_flat_degree'
          : 'respell_sharp_degree';
      }
    } else if (preferFlatsInKey && parsed.tonic.includes('#')) {
      correctedTonic = Note.enharmonic(parsed.tonic);
      wasRespelled = true;
      respellReasonKey = 'respell_flat_degree';
    }

    const suffixWithoutBass = baseToken.slice(parsed.tonic.length);
    const normalizedBase = `${correctedTonic}${suffixWithoutBass}`;
    const normalizedSymbol = slashBass ? `${normalizedBase}/${slashBass}` : normalizedBase;
    const updatedChord = Chord.get(normalizedBase);

    // Определение ступени и функции T-S-D
    const romans = Array.of('I', 'II', 'III', 'IV', 'V', 'VI', 'VII');
    let romanNumeral = '?';
    let harmonicFunction: HarmonicFunction = 'Borrow';

    if (matchingScaleIdx >= 0) {
      const baseRoman = romans.at(matchingScaleIdx) ?? '?';
      const isMinorQuality =
        updatedChord.quality === 'Minor' || updatedChord.quality === 'Diminished';
      romanNumeral = isMinorQuality ? baseRoman.toLowerCase() : baseRoman;
      if (updatedChord.quality === 'Diminished') {
        romanNumeral = `${romanNumeral}°`;
      }

      if (matchingScaleIdx === 0 || matchingScaleIdx === 5 || matchingScaleIdx === 2) {
        harmonicFunction = 'T';
      } else if (matchingScaleIdx === 3 || matchingScaleIdx === 1) {
        harmonicFunction = 'S';
      } else {
        harmonicFunction = 'D';
      }
    } else if (updatedChord.type.includes('dominant')) {
      romanNumeral = 'V7/x';
      harmonicFunction = 'SD';
    }

    // Проверка на побочную доминанту на V ступени в миноре (например, E7 в Am)
    if (matchingScaleIdx === 4 && mode === 'minor' && updatedChord.quality === 'Major') {
      romanNumeral = 'V';
      harmonicFunction = 'D';
    }

    const allVoicings = generateChordVoicings(normalizedSymbol, tuningStrings, 10);
    const soloScales = Chord.chordScales(normalizedBase).slice(0, 3);

    return {
      originalInput: token,
      normalizedSymbol,
      wasRespelled,
      respellReasonKey,
      romanNumeral,
      harmonicFunction,
      notes: updatedChord.notes,
      soloScales,
      allVoicings,
    };
  });

  const optimizedVoicings = optimizeVoiceLeading(rawAnalysis.map((item) => item.allVoicings));
  const finalChords: AnalyzedChordItem[] = rawAnalysis.map((item, idx) => {
    const nextChord = rawAnalysis.at(idx + 1);
    const commonNotesWithNext = nextChord
      ? item.notes.filter((n) => nextChord.notes.some((nn) => Note.chroma(nn) === Note.chroma(n)))
      : [];

    return {
      ...item,
      commonNotesWithNext,
      selectedVoicing: optimizedVoicings.at(idx) ?? null,
    };
  });

  void romanSet;

  return {
    detectedKey: `${tonic} ${mode}`,
    keyConfidence: confidence,
    chords: finalChords,
    timestamp: Date.now(),
  };
}
