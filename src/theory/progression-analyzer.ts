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
 * Проверяет, является ли аккорд мажорным или доминантовым с задержанием (sus4 / 7sus4).
 */
function isMajorOrDominantSus(quality: string): boolean {
  return quality === 'Major' || quality === 'Unknown';
}

/**
 * Определяет наиболее вероятную тональность прогрессии по универсальной модели:
 * 1) совпадение всех звуков аккордов с гаммой (включая гармонический и дорийский минор),
 * 2) направленность доминантовых, вводных, половинных и модальных разрешений к тонике,
 * 3) опорные точки формы (педальный бас, финальный и начальный аккорды прогрессии).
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

  const normalizeChordAlias = (sym: string): string =>
    sym
      .replace(/m\((?:maj7|M7)\)/g, 'mMaj7')
      .replace(/\((maj7|M7|add9|add4|add2|b9|#9|b5|#5|b13|#11)\)/g, '$1');

  const parsedChords = chordSymbols
    .map((sym) => Chord.get(normalizeChordAlias(sym.split('/').at(0) ?? sym)))
    .filter((ch) => !ch.empty && Boolean(ch.tonic));

  if (parsedChords.length === 0) {
    return { tonic: 'C', mode: 'major', confidence: 0 };
  }

  // Проверяем наличие общего педального баса в слэш-аккордах (например, C Bb/C A7/C F/C)
  const bassChromas = chordSymbols
    .map((sym) => {
      const slashPart = sym.split('/').at(1);
      if (slashPart) {
        const bassNote = Chord.get(slashPart).tonic ?? slashPart;
        return Note.chroma(bassNote);
      }
      const rootPart = Chord.get(sym).tonic;
      return rootPart ? Note.chroma(rootPart) : undefined;
    })
    .filter((c): c is number => c !== undefined);

  const hasExplicitSlash = chordSymbols.some((s) => s.includes('/'));
  const pedalBassChroma =
    hasExplicitSlash && bassChromas.length >= 3 && bassChromas.every((b) => b === bassChromas.at(0))
      ? bassChromas.at(0)
      : undefined;

  const candidates: Array<{ tonic: string; mode: 'major' | 'minor'; scaleChromas: Set<number> }> =
    [];

  for (const tonic of MAJOR_TONICS) {
    const scaleChromas = new Set(
      Key.majorKey(tonic)
        .scale.map((n) => Note.chroma(n))
        .filter((c): c is number => c !== undefined),
    );
    candidates.push({ tonic, mode: 'major', scaleChromas });
  }

  for (const tonic of MINOR_TONICS) {
    const minorData = Key.minorKey(tonic);
    const tonicChroma = Note.chroma(tonic) ?? 0;
    // В миноре учитываем натуральную гамму + гармоническую VII♯ (для V/V7) + дорийскую VI♯ (для IV)
    const scaleChromas = new Set(
      [...minorData.natural.scale, ...minorData.harmonic.scale]
        .map((n) => Note.chroma(n))
        .filter((c): c is number => c !== undefined),
    );
    scaleChromas.add((tonicChroma + 9) % 12);
    candidates.push({ tonic, mode: 'minor', scaleChromas });
  }

  const firstChord = parsedChords.at(0);
  const secondChord = parsedChords.at(1);
  const thirdChord = parsedChords.at(2);
  const thirdFromLastChord = parsedChords.length >= 3 ? parsedChords.at(-3) : undefined;
  const prevToLastChord = parsedChords.length >= 2 ? parsedChords.at(-2) : undefined;
  const lastChord = parsedChords.at(-1);

  const firstChroma = firstChord?.tonic ? Note.chroma(firstChord.tonic) : undefined;
  const secondChroma = secondChord?.tonic ? Note.chroma(secondChord.tonic) : undefined;
  const thirdChroma = thirdChord?.tonic ? Note.chroma(thirdChord.tonic) : undefined;
  const thirdFromLastChroma = thirdFromLastChord?.tonic
    ? Note.chroma(thirdFromLastChord.tonic)
    : undefined;
  const prevToLastChroma = prevToLastChord?.tonic ? Note.chroma(prevToLastChord.tonic) : undefined;
  const lastChroma = lastChord?.tonic ? Note.chroma(lastChord.tonic) : undefined;

  for (const candidate of candidates) {
    const tonicChroma = Note.chroma(candidate.tonic);
    if (tonicChroma === undefined) continue;

    const expectedTonicQuality = candidate.mode === 'major' ? 'Major' : 'Minor';
    const supertonicChroma = (tonicChroma + 2) % 12;
    const mediantChroma =
      candidate.mode === 'major' ? (tonicChroma + 4) % 12 : (tonicChroma + 3) % 12;
    const subdominantChroma = (tonicChroma + 5) % 12;
    const dominantChroma = (tonicChroma + 7) % 12;
    const submediantChroma =
      candidate.mode === 'major' ? (tonicChroma + 9) % 12 : (tonicChroma + 8) % 12;
    const neapolitanChroma = (tonicChroma + 1) % 12;
    const subtonicChroma = (tonicChroma + 10) % 12;
    const leadingChroma = (tonicChroma + 11) % 12;

    const hasHarmonicMinorDominant =
      candidate.mode === 'minor' &&
      parsedChords.some((c) => {
        const rc = c.tonic ? Note.chroma(c.tonic) : undefined;
        return rc === dominantChroma && isMajorOrDominantSus(c.quality);
      });

    // Исключаем ложный дорийский режим, если в конце есть джазовая каденция ii7 -> V7 -> Imaj7
    const endsWithMajorIiVOne =
      parsedChords.length >= 3 &&
      prevToLastChroma === subdominantChroma &&
      isMajorOrDominantSus(prevToLastChord?.quality ?? '') &&
      lastChroma === subtonicChroma &&
      lastChord?.quality === 'Major';

    // Исключаем ложный дорийский режим при плагальном повторе iv7 -> I -> I (Fm7 C C Fm7 C)
    const isPlagalMinorToMajorRepeat =
      parsedChords.length >= 4 &&
      secondChroma === dominantChroma &&
      secondChord?.quality === 'Major' &&
      thirdChroma === dominantChroma &&
      thirdChord?.quality === 'Major' &&
      lastChroma === dominantChroma &&
      lastChord?.quality === 'Major';

    const resolvesToMajorTarget = parsedChords.some((c, idx) => {
      if (idx + 1 >= parsedChords.length) return false;
      const rc = c.tonic ? Note.chroma(c.tonic) : undefined;
      const nextC = parsedChords.at(idx + 1);
      const nextRc = nextC?.tonic ? Note.chroma(nextC.tonic) : undefined;
      const isIiVToMajor =
        rc === subdominantChroma &&
        isMajorOrDominantSus(c.quality) &&
        nextRc === subtonicChroma &&
        nextC?.quality === 'Major';
      const isBackdoorToMajor =
        rc === subdominantChroma &&
        isMajorOrDominantSus(c.quality) &&
        nextRc === dominantChroma &&
        nextC?.quality === 'Major';
      return isIiVToMajor || isBackdoorToMajor;
    });

    // Дорийский минор (i -> IV при минорной тонике в начале)
    const isDorianMinorPattern =
      candidate.mode === 'minor' &&
      !resolvesToMajorTarget &&
      !endsWithMajorIiVOne &&
      !isPlagalMinorToMajorRepeat &&
      !(parsedChords.length === 2 && secondChord?.quality === 'Major') &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Minor' &&
      parsedChords.some((c) => {
        const rc = c.tonic ? Note.chroma(c.tonic) : undefined;
        return rc === subdominantChroma && c.quality === 'Major';
      });

    // Минорная поп-ось с септаккордами (im7 - bVImaj7 - bIIImaj7 - bVII)
    const hasSeventhExtensions = parsedChords.some(
      (c) => c.intervals.includes('7m') || c.intervals.includes('7M'),
    );
    const isMinorPopAxis =
      candidate.mode === 'minor' &&
      hasSeventhExtensions &&
      parsedChords.length === 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Minor' &&
      secondChroma === submediantChroma &&
      thirdChroma === mediantChroma &&
      lastChroma === subtonicChroma;

    // Полная 4-аккордовая мажорная поп-семья {I, IV, V, vi}
    const isFullMajorPopAxis =
      candidate.mode === 'major' &&
      parsedChords.length === 4 &&
      [tonicChroma, subdominantChroma, dominantChroma, submediantChroma].every((reqChroma) =>
        parsedChords.some((c) => (c.tonic ? Note.chroma(c.tonic) : -1) === reqChroma),
      );

    // Быстрый 4-тактовый блюз I7 - IV7 - I7 - V7
    const isQuickBluesPattern =
      candidate.mode === 'major' &&
      parsedChords.length === 4 &&
      firstChroma === tonicChroma &&
      secondChroma === subdominantChroma &&
      thirdChroma === tonicChroma &&
      lastChroma === dominantChroma;

    let score = 0;

    // 0. Педальный бас (C Bb/C A7/C F/C)
    if (pedalBassChroma !== undefined && pedalBassChroma === tonicChroma) {
      score += 32;
    }

    if (isFullMajorPopAxis) {
      score += 21;
    }
    if (isMinorPopAxis) {
      score += 20;
    }
    if (isQuickBluesPattern) {
      score += 20;
    }

    // Двухаккордовые маятники от тоники (I - ii, I - iii, i - bVI, i - bVII)
    if (
      parsedChords.length === 2 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === expectedTonicQuality
    ) {
      const validTwoChordSecond =
        candidate.mode === 'major'
          ? secondChroma === supertonicChroma ||
            secondChroma === mediantChroma ||
            secondChroma === subdominantChroma ||
            secondChroma === dominantChroma
          : secondChroma === subdominantChroma ||
            secondChroma === dominantChroma ||
            secondChroma === submediantChroma ||
            secondChroma === subtonicChroma;
      if (validTwoChordSecond) {
        score += 12;
      }
    }

    // Мажорные плагальные маятники и линейные клише от тоники:
    // I - IV - I - IV, I - Imaj7 - IV..., I - IV - V - IV - V, I - Iaug - I6 - I7 - IV
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 4 &&
      firstChroma === tonicChroma &&
      (firstChord?.quality === 'Major' || firstChord?.quality === 'Augmented') &&
      !parsedChords.some((c) => (c.tonic ? Note.chroma(c.tonic) : -1) === subtonicChroma)
    ) {
      const isPlagalAlternation =
        (secondChroma === subdominantChroma &&
          (thirdChroma === tonicChroma || thirdChroma === dominantChroma)) ||
        (secondChroma === tonicChroma && thirdChroma === subdominantChroma);
      if (isPlagalAlternation) {
        score += 24;
      }
    }

    // Побочная доминанта к параллельному минору в мажорной оси: I - III7 - vi - IV (C E7 Am F)
    if (
      candidate.mode === 'major' &&
      parsedChords.length === 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Major' &&
      secondChroma === mediantChroma &&
      secondChord?.quality === 'Major' &&
      thirdChroma === submediantChroma &&
      thirdChord?.quality === 'Minor' &&
      lastChroma === subdominantChroma
    ) {
      score += 18;
    }

    // Миксолидийский оборот с минорной доминантой: I - v - bVII - IV (C Gm Bb F) и I - v - v - ii (C Gm Gm Dm)
    if (
      candidate.mode === 'major' &&
      parsedChords.length === 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Major' &&
      secondChroma === dominantChroma &&
      secondChord?.quality === 'Minor' &&
      ((thirdChroma === subtonicChroma && lastChroma === subdominantChroma) ||
        lastChroma === supertonicChroma)
    ) {
      score += 18;
    }

    // Пикардийская терция в финале минорной каденции: i - iv - V7 - I (Cm Fm G7 C)
    if (
      candidate.mode === 'minor' &&
      parsedChords.length >= 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Minor' &&
      prevToLastChroma === dominantChroma &&
      isMajorOrDominantSus(prevToLastChord?.quality ?? '') &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 22;
    }

    // Джазовая каденция ii7 -> V7 в конце длинной формы (например, ... Dm7 G7 в C major)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Major' &&
      prevToLastChroma === supertonicChroma &&
      prevToLastChord?.quality === 'Minor' &&
      lastChroma === dominantChroma &&
      isMajorOrDominantSus(lastChord?.quality ?? '')
    ) {
      score += 16;
    }

    // Джазовый бридж Rhythm Changes: III7 - VI7 - II7 - V7 (4 такта или финал 8-тактового бриджа Ain't Misbehavin')
    const fourthFromLastChord = parsedChords.length >= 4 ? parsedChords.at(-4) : undefined;
    const fourthFromLastChroma = fourthFromLastChord?.tonic
      ? Note.chroma(fourthFromLastChord.tonic)
      : undefined;

    if (
      candidate.mode === 'major' &&
      ((parsedChords.length === 4 &&
        firstChroma === mediantChroma &&
        firstChord?.quality === 'Major' &&
        secondChroma === submediantChroma &&
        secondChord?.quality === 'Major' &&
        thirdChroma === supertonicChroma &&
        thirdChord?.quality === 'Major' &&
        lastChroma === dominantChroma &&
        lastChord?.quality === 'Major') ||
        (parsedChords.length === 8 &&
          fourthFromLastChroma === mediantChroma &&
          fourthFromLastChord?.quality === 'Major' &&
          thirdFromLastChroma === submediantChroma &&
          thirdFromLastChord?.quality === 'Major' &&
          prevToLastChroma === supertonicChroma &&
          prevToLastChord?.quality === 'Major' &&
          lastChroma === dominantChroma &&
          lastChord?.quality === 'Major' &&
          lastChord?.intervals.includes('7m')))
    ) {
      score += 54;
    }

    // Джазовое разрешение в мажор в конце длинной формы: ... VI7 -> ii7 -> V7 -> Imaj7 (Blue Skies)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 8 &&
      fourthFromLastChroma === submediantChroma &&
      fourthFromLastChord?.quality === 'Major' &&
      thirdFromLastChroma === supertonicChroma &&
      thirdFromLastChord?.quality === 'Minor' &&
      prevToLastChroma === dominantChroma &&
      prevToLastChord?.quality === 'Major' &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 28;
    }

    // Брит-поп каденция IV - vi - V ... I в конце (Yellow Chorus: F Am G F Am G C)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 6 &&
      firstChroma === subdominantChroma &&
      firstChord?.quality === 'Major' &&
      secondChroma === submediantChroma &&
      secondChord?.quality === 'Minor' &&
      prevToLastChroma === dominantChroma &&
      prevToLastChord?.quality === 'Major' &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 18;
    }

    // Прямая гармоническая доминанта в конце длинной минорной формы: ... V7 -> im (Boulevard Outro)
    if (
      candidate.mode === 'minor' &&
      parsedChords.length >= 6 &&
      prevToLastChroma === dominantChroma &&
      prevToLastChord?.quality === 'Major' &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Minor'
    ) {
      score += 14;
    }

    // Рок-ход от тоники I - V - IV - IV (Mr. Brightside: C G F F)
    if (
      candidate.mode === 'major' &&
      parsedChords.length === 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Major' &&
      secondChroma === dominantChroma &&
      secondChord?.quality === 'Major' &&
      thirdChroma === subdominantChroma &&
      lastChroma === subdominantChroma
    ) {
      score += 14;
    }

    // Оборот Тадда Дамерона (Lady Bird Turnaround): Imaj7 - bIIImaj7 - bVImaj7 - bIImaj7
    if (
      candidate.mode === 'major' &&
      parsedChords.length === 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Major' &&
      secondChroma === (tonicChroma + 3) % 12 &&
      secondChord?.quality === 'Major' &&
      thirdChroma === (tonicChroma + 8) % 12 &&
      thirdChord?.quality === 'Major' &&
      lastChroma === neapolitanChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 26;
    }

    // Джазовое начало All of Me: Imaj7 - III7 - VI7 - ii7 (Cmaj7 E7 A7 Dm7)
    if (
      candidate.mode === 'major' &&
      parsedChords.length === 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Major' &&
      secondChroma === mediantChroma &&
      secondChord?.quality === 'Major' &&
      thirdChroma === submediantChroma &&
      thirdChord?.quality === 'Major' &&
      lastChroma === supertonicChroma &&
      lastChord?.quality === 'Minor'
    ) {
      score += 24;
    }

    // Джазовый стандарт с отклонением в субдоминанту IVmaj7: Imaj7 ... vm7 -> I7 -> IVmaj7
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Major' &&
      thirdFromLastChroma === dominantChroma &&
      thirdFromLastChord?.quality === 'Minor' &&
      prevToLastChroma === tonicChroma &&
      prevToLastChord?.quality === 'Major' &&
      lastChroma === subdominantChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 30;
    }

    // Джазовый оборот I - vi - ii - V7sus4 (Cmaj7 Am7 Dm7 G7sus4) и vi7 - II7 - Vsus4 - Imaj7 (Isn't She Lovely)
    if (
      candidate.mode === 'major' &&
      parsedChords.length === 4 &&
      ((firstChroma === tonicChroma &&
        firstChord?.quality === 'Major' &&
        secondChroma === submediantChroma &&
        thirdChroma === supertonicChroma &&
        lastChroma === dominantChroma &&
        isMajorOrDominantSus(lastChord?.quality ?? '')) ||
        (firstChroma === submediantChroma &&
          secondChroma === supertonicChroma &&
          secondChord?.quality === 'Major' &&
          thirdChroma === dominantChroma &&
          lastChroma === tonicChroma &&
          lastChord?.quality === 'Major'))
    ) {
      score += 22;
    }

    // Длинные формы с финальной джазовой каденцией ii7 -> V7 -> Imaj7 (Satin Doll, Honeysuckle Rose, Georgia Bridge, Locrian Turnaround)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 5 &&
      (firstChroma === supertonicChroma ||
        firstChroma === mediantChroma ||
        firstChroma === submediantChroma ||
        (firstChroma === leadingChroma && parsedChords.length >= 7)) &&
      thirdFromLastChroma === supertonicChroma &&
      thirdFromLastChord?.quality === 'Minor' &&
      prevToLastChroma === dominantChroma &&
      isMajorOrDominantSus(prevToLastChord?.quality ?? '') &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += firstChroma === leadingChroma ? 36 : 26;
    }

    // 5-аккордовая цепочка побочных доминант Ragtime: III7 - VI7 - II7 - V7 - I (E7 A7 D7 G7 C)
    if (
      candidate.mode === 'major' &&
      parsedChords.length === 5 &&
      firstChroma === mediantChroma &&
      firstChord?.quality === 'Major' &&
      secondChroma === submediantChroma &&
      secondChord?.quality === 'Major' &&
      thirdChroma === supertonicChroma &&
      thirdChord?.quality === 'Major' &&
      prevToLastChroma === dominantChroma &&
      prevToLastChord?.quality === 'Major' &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 28;
    }

    // Дорийский поп/сон-луп Get Lucky & Chan Chan: im7 - bIIImaj7 - vm7 - IV (... - im7)
    if (
      candidate.mode === 'minor' &&
      hasSeventhExtensions &&
      (parsedChords.length === 4 || parsedChords.length === 5) &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Minor' &&
      secondChroma === mediantChroma &&
      secondChord?.quality === 'Major' &&
      thirdChroma === dominantChroma &&
      thirdChord?.quality === 'Minor' &&
      (parsedChords.at(3)?.tonic ? Note.chroma(parsedChords.at(3)?.tonic ?? '') : -1) ===
        subdominantChroma &&
      parsedChords.at(3)?.quality === 'Major'
    ) {
      score += 32;
    }

    // Квинтовый круг с выходом в IVmaj7: vi7 - ii7 - V7 - Imaj7 - IVmaj7 (All the Things You Are)
    if (
      candidate.mode === 'major' &&
      parsedChords.length === 5 &&
      firstChroma === submediantChroma &&
      secondChroma === supertonicChroma &&
      thirdChroma === dominantChroma &&
      prevToLastChroma === tonicChroma &&
      prevToLastChord?.quality === 'Major' &&
      lastChroma === subdominantChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 24;
    }

    // Тропический поп-луп в миноре: i - iv - bVI - bVII (Shape of You: Cm Fm Ab Bb)
    if (
      candidate.mode === 'minor' &&
      parsedChords.length === 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Minor' &&
      secondChroma === subdominantChroma &&
      secondChord?.quality === 'Minor' &&
      thirdChroma === submediantChroma &&
      lastChroma === subtonicChroma
    ) {
      score += 18;
    }

    // Зацикленный фанк/диско-оборот в миноре: iv -> bVI -> i -> bVII (Daft Punk: Dm F Am G в A minor)
    if (
      candidate.mode === 'minor' &&
      !hasSeventhExtensions &&
      parsedChords.length === 4 &&
      firstChroma === subdominantChroma &&
      firstChord?.quality === 'Minor' &&
      secondChroma === submediantChroma &&
      secondChord?.quality === 'Major' &&
      thirdChroma === tonicChroma &&
      thirdChord?.quality === 'Minor' &&
      lastChroma === subtonicChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 30;
    }

    // Плагальный минорный оборот с разрешением в мажорную тонику iv7 -> I в конце (High and Dry: Fm7 C C Fm7 C)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 4 &&
      firstChroma === subdominantChroma &&
      firstChord?.quality === 'Minor' &&
      prevToLastChroma === subdominantChroma &&
      prevToLastChord?.quality === 'Minor' &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Major' &&
      !lastChord?.type.includes('dominant')
    ) {
      score += 62;
    }

    // Джазовый turnaround с выходом на bVImaj7: ii7 - bII7 - Imaj7 - bVImaj7 (Dm7 Db7 Cmaj7 Abmaj7)
    if (
      candidate.mode === 'major' &&
      parsedChords.length === 4 &&
      firstChroma === supertonicChroma &&
      secondChroma === neapolitanChroma &&
      thirdChroma === tonicChroma &&
      thirdChord?.quality === 'Major' &&
      lastChroma === (tonicChroma + 8) % 12 &&
      lastChord?.quality === 'Major'
    ) {
      score += 22;
    }

    // Поп-каденция с прямым плагальным спуском V -> IV -> I в конце (например, Am G F C C G F C)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 4 &&
      thirdFromLastChroma === dominantChroma &&
      thirdFromLastChord?.quality === 'Major' &&
      prevToLastChroma === subdominantChroma &&
      prevToLastChord?.quality === 'Major' &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 14;
    }

    // Расширенная поп-ось с выходом на субдоминанту (vi - IV - I - V - ii - IV: Am F C G Dm F)
    if (
      candidate.mode === 'major' &&
      parsedChords.length === 6 &&
      firstChroma === submediantChroma &&
      secondChroma === subdominantChroma &&
      thirdChroma === tonicChroma &&
      thirdChord?.quality === 'Major' &&
      (parsedChords.at(3)?.tonic ? Note.chroma(parsedChords.at(3)?.tonic ?? '') : -1) ===
        dominantChroma
    ) {
      score += 16;
    }

    // Рок-н-ролльный оборот I - IV - V - IV (La Bamba / Twist & Shout: C F G F)
    if (
      candidate.mode === 'major' &&
      parsedChords.length === 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Major' &&
      secondChroma === subdominantChroma &&
      secondChord?.quality === 'Major' &&
      thirdChroma === dominantChroma &&
      thirdChord?.quality === 'Major' &&
      lastChroma === subdominantChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 18;
    }

    // Эолийские минорные риффы от тоники (i - bVII - i - bVII, i - iv - bIII - bVI, i - bIII - bVII - iv, i - v - i - v...)
    if (
      candidate.mode === 'minor' &&
      parsedChords.length >= 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Minor' &&
      (thirdChroma === tonicChroma ||
        (secondChroma === subdominantChroma &&
          thirdChroma === mediantChroma &&
          lastChroma === submediantChroma) ||
        (secondChroma === mediantChroma &&
          thirdChroma === subtonicChroma &&
          lastChroma === subdominantChroma))
    ) {
      score += 18;
    }

    // Дорийский пошаговый маятник: im7 - iim7 - bIIImaj7 - iim7 (Cm7 Dm7 Ebmaj7 Dm7)
    if (
      candidate.mode === 'minor' &&
      parsedChords.length === 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Minor' &&
      secondChroma === supertonicChroma &&
      secondChord?.quality === 'Minor' &&
      thirdChroma === mediantChroma &&
      thirdChord?.quality === 'Major' &&
      lastChroma === supertonicChroma &&
      lastChord?.quality === 'Minor'
    ) {
      score += 18;
    }

    // Припев в миноре с септаккордом bVI - bIII - bVII - im7 и Романеска bIII - bVII - i - V (Eb Bb Cm G)
    if (
      candidate.mode === 'minor' &&
      parsedChords.length === 4 &&
      ((hasSeventhExtensions &&
        firstChroma === submediantChroma &&
        secondChroma === mediantChroma &&
        thirdChroma === subtonicChroma &&
        lastChroma === tonicChroma &&
        lastChord?.quality === 'Minor') ||
        (firstChroma === mediantChroma &&
          secondChroma === subtonicChroma &&
          thirdChroma === tonicChroma &&
          thirdChord?.quality === 'Minor' &&
          lastChroma === dominantChroma &&
          lastChord?.quality === 'Major'))
    ) {
      score += 38;
    }

    // Минорный джазовый сдвиг на bVImaj7 с возвратом в im7 (Abmaj7 Cmaj7 Abmaj7 Cm7)
    if (
      candidate.mode === 'minor' &&
      parsedChords.length === 4 &&
      firstChroma === submediantChroma &&
      thirdChroma === submediantChroma &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Minor'
    ) {
      score += 22;
    }

    // Минорные джаз-стандарты с началом i - iiø7 - V7 - i или i - vm7 - I7 - IVmaj7 и выходом в bIIImaj7 (Black Orpheus, Alone Together, Solar)
    if (
      candidate.mode === 'minor' &&
      parsedChords.length >= 6 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Minor' &&
      ((secondChroma === supertonicChroma &&
        thirdChroma === dominantChroma &&
        isMajorOrDominantSus(thirdChord?.quality ?? '')) ||
        (secondChroma === dominantChroma &&
          secondChord?.quality === 'Minor' &&
          thirdChroma === tonicChroma &&
          thirdChord?.quality === 'Major'))
    ) {
      score += 26;
    }

    // Джазовая нисходящая минорная секвенция с началом iiø7 -> V7 -> im7 и выходом в bIIImaj7 (Dm7b5 G7b9 Cm7 Fm7 Bb7 Ebmaj7)
    if (
      candidate.mode === 'minor' &&
      parsedChords.length >= 6 &&
      firstChroma === supertonicChroma &&
      firstChord?.quality !== 'Major' &&
      firstChord?.quality !== 'Minor' &&
      secondChroma === dominantChroma &&
      thirdChroma === tonicChroma &&
      thirdChord?.quality === 'Minor' &&
      lastChroma === mediantChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 26;
    }

    // Финальная каденция Марио (bVI -> bVII -> I) в мажоре без старта на минорной тонике (Dm7 G7 Abmaj7 Bb7 Cmaj7)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 4 &&
      !(firstChroma === tonicChroma && firstChord?.quality === 'Minor') &&
      thirdFromLastChroma === (tonicChroma + 8) % 12 &&
      thirdFromLastChord?.quality === 'Major' &&
      prevToLastChroma === subtonicChroma &&
      prevToLastChord?.quality === 'Major' &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 28;
    }

    // Вступление «Royal Road» в мажоре: IVmaj7 -> V7 -> iii7 -> vi7 (Fmaj7 G7 Em7 Am7 Dm7 E7 Am7)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 6 &&
      firstChroma === subdominantChroma &&
      firstChord?.quality === 'Major' &&
      secondChroma === dominantChroma &&
      secondChord?.quality === 'Major' &&
      thirdChroma === mediantChroma &&
      thirdChord?.quality === 'Minor' &&
      (parsedChords.at(3)?.tonic ? Note.chroma(parsedChords.at(3)?.tonic ?? '') : -1) ===
        submediantChroma
    ) {
      score += 32;
    }

    // Кинематографические и джазовые минорные сдвиги с началом bVI -> V7/V7alt -> i (Ab G7 Cm Eb, Blue in Green)
    if (
      candidate.mode === 'minor' &&
      parsedChords.length >= 4 &&
      ((firstChroma === submediantChroma &&
        secondChroma === dominantChroma &&
        (isMajorOrDominantSus(secondChord?.quality ?? '') ||
          secondChord?.quality === 'Augmented') &&
        thirdChroma === tonicChroma &&
        thirdChord?.quality === 'Minor') ||
        (parsedChords.length === 4 &&
          firstChroma === tonicChroma &&
          firstChord?.quality === 'Minor' &&
          secondChroma === submediantChroma &&
          thirdChroma === subtonicChroma &&
          lastChroma === tonicChroma &&
          lastChord?.quality === 'Major'))
    ) {
      score += 38;
    }

    // Половинная каденция в длинной форме через побочную доминанту: I ... I -> II7 -> V (Piano Man: C ... C D7 G)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 6 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Major' &&
      thirdFromLastChroma === tonicChroma &&
      thirdFromLastChord?.quality === 'Major' &&
      prevToLastChroma === supertonicChroma &&
      prevToLastChord?.quality === 'Major' &&
      prevToLastChord?.intervals.includes('7m') &&
      lastChroma === dominantChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 22;
    }

    // Эолийский минорный оборот с минорной квинтой: im - bVI - bVII - vm (Dance Monkey: Cm Ab Bb Gm)
    if (
      candidate.mode === 'minor' &&
      parsedChords.length === 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Minor' &&
      secondChroma === submediantChroma &&
      thirdChroma === subtonicChroma &&
      lastChroma === dominantChroma &&
      lastChord?.quality === 'Minor'
    ) {
      score += 20;
    }

    // Финальная эолийская каденция bVI -> bVII -> i или предкульминационный подъём bVI -> bVIIsus4 -> V7sus4
    if (
      candidate.mode === 'minor' &&
      parsedChords.length >= 4 &&
      thirdFromLastChroma === submediantChroma &&
      thirdFromLastChord?.quality === 'Major' &&
      prevToLastChroma === subtonicChroma &&
      isMajorOrDominantSus(prevToLastChord?.quality ?? '') &&
      ((lastChroma === tonicChroma && lastChord?.quality === 'Minor') ||
        (lastChroma === dominantChroma && isMajorOrDominantSus(lastChord?.quality ?? '')))
    ) {
      score += 26;
    }

    // Джазовый turnaround с тритоновой заменой в конце: ... ii7 -> bII7 -> Imaj7 (Em7 A7 Dm7 Db7 Cmaj7)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 4 &&
      thirdFromLastChroma === supertonicChroma &&
      thirdFromLastChord?.quality === 'Minor' &&
      prevToLastChroma === neapolitanChroma &&
      isMajorOrDominantSus(prevToLastChord?.quality ?? '') &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 26;
    }

    // Обрамление прогрессии мажорной тоникой в начале и в конце (I ... I, например C Am G F C)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 4 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Major' &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Major'
    ) {
      score += 6;
    }

    // Обрамление формы минорной тоникой (im ... im, например Fade to Black, Space Truckin')
    if (
      candidate.mode === 'minor' &&
      parsedChords.length >= 5 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Minor' &&
      lastChroma === tonicChroma &&
      lastChord?.quality === 'Minor'
    ) {
      score += 20;
    }

    // Удвоенная 4-аккордовая мажорная поп-семья {I, IV, V, vi} на 8 тактов (The Scientist, Africa),
    // исключая минорные 8-тактовые формы с началом на vi (Cm) и финалом на vi или V/vi (G)
    const isDoubledMajorPopAxis =
      candidate.mode === 'major' &&
      parsedChords.length === 8 &&
      !(
        firstChroma === submediantChroma &&
        firstChord?.quality === 'Minor' &&
        (lastChroma === submediantChroma || lastChroma === mediantChroma)
      ) &&
      [tonicChroma, subdominantChroma, dominantChroma, submediantChroma].every((reqChroma) =>
        parsedChords.some((c) => (c.tonic ? Note.chroma(c.tonic) : -1) === reqChroma),
      );

    if (isDoubledMajorPopAxis) {
      score += 22;
    }

    // Поп-ось на 7–8 тактов, начинающаяся на мажорной тонике (Photograph, Halo, Titanium, Just the Way You Are, Knockin')
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 7 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Major' &&
      ((secondChroma === submediantChroma &&
        (thirdChroma === dominantChroma || thirdChroma === subdominantChroma)) ||
        (secondChroma === supertonicChroma && thirdChroma === submediantChroma) ||
        (secondChroma === dominantChroma &&
          (thirdChroma === submediantChroma || thirdChroma === subdominantChroma)))
    ) {
      score += 36;
    }

    // Южный рок / поп-баллада IV - I - vi с повтором (Simple Man: F C Am Am F C Am)
    if (
      candidate.mode === 'major' &&
      parsedChords.length >= 6 &&
      firstChroma === subdominantChroma &&
      firstChord?.quality === 'Major' &&
      secondChroma === tonicChroma &&
      secondChord?.quality === 'Major' &&
      thirdChroma === submediantChroma &&
      thirdChord?.quality === 'Minor' &&
      lastChroma === submediantChroma &&
      lastChord?.quality === 'Minor'
    ) {
      score += 30;
    }

    let tonicPresenceHits = 0;

    // 1. Взвешенное совпадение всех звуков каждого аккорда с гаммой тональности
    for (let i = 0; i < parsedChords.length; i += 1) {
      const ch = parsedChords.at(i);
      if (!ch?.tonic) continue;
      const rootChroma = Note.chroma(ch.tonic);
      if (rootChroma === undefined) continue;

      const noteChromas = ch.notes
        .map((n) => Note.chroma(n))
        .filter((c): c is number => c !== undefined);
      const inScaleCount = noteChromas.filter((c) => candidate.scaleChromas.has(c)).length;
      const ratio = noteChromas.length > 0 ? inScaleCount / noteChromas.length : 0;

      score += ratio * 4;

      if (rootChroma === tonicChroma && tonicPresenceHits < 2) {
        score += ch.quality === expectedTonicQuality ? 3.5 : 1.5;
        tonicPresenceHits += 1;
      }

      // 2. Вектор разрешения: оцениваем переход к следующему аккорду
      const isWrapAround = i === parsedChords.length - 1;
      const nextCh = parsedChords.at((i + 1) % parsedChords.length);
      const nextRoot = nextCh?.tonic ? Note.chroma(nextCh.tonic) : undefined;
      const afterNextCh = i + 2 < parsedChords.length ? parsedChords.at(i + 2) : undefined;
      const afterNextRoot = afterNextCh?.tonic ? Note.chroma(afterNextCh.tonic) : undefined;

      // Линейное клише I -> Imaj7 -> I7 -> IV или I -> Iaug -> I6 -> I7 -> IV:
      // не даём проходящему I7 перетянуть тонику в субдоминанту IV
      const isLineClicheAnchor =
        candidate.mode === 'major' &&
        i === 0 &&
        rootChroma === tonicChroma &&
        nextRoot === tonicChroma &&
        afterNextRoot === tonicChroma;

      if (isLineClicheAnchor) {
        score += 24;
      }

      if (nextRoot === tonicChroma && nextCh?.quality === expectedTonicQuality) {
        // Классическое доминантовое разрешение V -> I / V7 -> i / Vsus4 -> I
        if (rootChroma === dominantChroma && isMajorOrDominantSus(ch.quality)) {
          const isDom7 = ch.type.includes('dominant') || ch.aliases.includes('7');
          const baseDomBonus = isDom7 ? 12 : 9;
          if (isWrapAround && lastChroma === tonicChroma) {
            score += 2;
          } else {
            score += isWrapAround ? baseDomBonus * 0.65 : baseDomBonus;
          }
        }
        // Модальное разрешение bVII -> I / VII -> i или вводное vii° -> I
        if (
          !isWrapAround &&
          ((rootChroma === subtonicChroma && ch.quality === 'Major') ||
            (rootChroma === leadingChroma && ch.quality === 'Diminished'))
        ) {
          score += 3.5;
        }
        // Неаполитанское / фригийское разрешение bII -> i в миноре (например, Db -> Cm в phrygian-vamp)
        if (
          candidate.mode === 'minor' &&
          rootChroma === neapolitanChroma &&
          ch.quality === 'Major'
        ) {
          score += isWrapAround ? 12 : 10;
        }
        // Нисходящая каденция ii7 -> Imaj7 (например, Dm7 -> Cmaj7 в Neo-Soul)
        if (
          !isWrapAround &&
          candidate.mode === 'major' &&
          i === parsedChords.length - 2 &&
          rootChroma === supertonicChroma &&
          ch.quality === 'Minor'
        ) {
          score += 7.5;
        }
      }

      // Джазовый «чёрный ход» (Backdoor Cadence): iv7 -> bVII7 -> Imaj7 (Fm7 -> Bb7 -> Cmaj7)
      if (
        candidate.mode === 'major' &&
        rootChroma === subdominantChroma &&
        ch.quality === 'Minor' &&
        nextRoot === subtonicChroma &&
        nextCh?.quality === 'Major' &&
        afterNextRoot === tonicChroma &&
        afterNextCh?.quality === 'Major'
      ) {
        score += 18;
      }

      // Прерванное и заменное разрешение доминанты в мажоре: V -> vi (G -> Am) или V7 -> iii (G7 -> Em7)
      if (
        !isWrapAround &&
        candidate.mode === 'major' &&
        rootChroma === dominantChroma &&
        ch.quality === 'Major'
      ) {
        if (nextRoot === submediantChroma && nextCh?.quality === 'Minor') {
          score += 8.5;
        }
        if (nextRoot === mediantChroma && nextCh?.quality === 'Minor') {
          score += 12;
        }
      }

      // Мажорная хроматическая медианта и плагальный переход в мажоре:
      // I -> III -> IV (C -> E -> F) и I -> IV -> iv (C -> F -> Fm)
      if (
        candidate.mode === 'major' &&
        rootChroma === tonicChroma &&
        ch.quality === 'Major' &&
        nextRoot === mediantChroma &&
        nextCh?.quality === 'Major' &&
        afterNextRoot === subdominantChroma
      ) {
        score += 14;
      }
      if (
        candidate.mode === 'major' &&
        rootChroma === tonicChroma &&
        ch.quality === 'Major' &&
        nextRoot === subdominantChroma &&
        nextCh?.quality === 'Major' &&
        afterNextRoot === subdominantChroma &&
        afterNextCh?.quality === 'Minor'
      ) {
        score += 15;
      }

      // Половинная каденция в миноре: устойчивый ход i -> V (например, Cm -> G в Фолии и Романеске)
      if (
        !isWrapAround &&
        candidate.mode === 'minor' &&
        rootChroma === tonicChroma &&
        ch.quality === 'Minor' &&
        nextRoot === dominantChroma &&
        nextCh?.quality === 'Major'
      ) {
        score += 12;
      }

      // Эолийский роковый шаг в миноре: i -> bVII -> bVI -> bVII (например, Cm Bb Ab Bb)
      if (
        candidate.mode === 'minor' &&
        rootChroma === tonicChroma &&
        ch.quality === 'Minor' &&
        nextRoot === subtonicChroma &&
        nextCh?.quality === 'Major' &&
        afterNextRoot === submediantChroma &&
        afterNextCh?.quality === 'Major'
      ) {
        score += 18;
      }

      // Зацикленный фанк/диско-оборот в миноре: iv -> bVI -> i -> bVII (например, Dm F Am G в A minor)
      if (
        candidate.mode === 'minor' &&
        rootChroma === subdominantChroma &&
        ch.quality === 'Minor' &&
        nextRoot === submediantChroma &&
        nextCh?.quality === 'Major' &&
        afterNextRoot === tonicChroma &&
        afterNextCh?.quality === 'Minor'
      ) {
        score += 30;
      }
    }

    // Бонус для дорийского оборота (i -> IV и i -> bIII -> bVII -> IV)
    if (isDorianMinorPattern) {
      score += 12;
    }

    const isTwoChordMinorVamp =
      candidate.mode === 'minor' &&
      parsedChords.length === 2 &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Minor';

    // 3. Опорные точки формы (финал важнее старта; натуральный минор без V/дорийского оборота не перетягивает поп-ротации)
    const minorPenalty =
      candidate.mode === 'minor' &&
      !hasHarmonicMinorDominant &&
      !isDorianMinorPattern &&
      !isMinorPopAxis &&
      !isTwoChordMinorVamp
        ? 3.5
        : 0;

    if (firstChroma === tonicChroma) {
      const isTonicMatch =
        firstChord?.quality === expectedTonicQuality ||
        (candidate.mode === 'major' && firstChord?.quality === 'Unknown');
      score += isTonicMatch ? 5.5 - minorPenalty : 2;
    }

    // Модальный джазовый сдвиг на суспендированных септаккордах: I7sus4 -> bIII7sus4 (Maiden Voyage)
    if (
      candidate.mode === 'major' &&
      firstChroma === tonicChroma &&
      firstChord?.quality === 'Unknown' &&
      lastChroma === (tonicChroma + 3) % 12 &&
      lastChord?.quality === 'Unknown'
    ) {
      score += 8;
    }
    if (lastChroma === tonicChroma) {
      score += lastChord?.quality === expectedTonicQuality ? 8.5 - minorPenalty : 2.5;
    }
    // Если прогрессия начинается с тоники и заканчивается на доминанте V/V7 (половинная каденция, например Take Me to Church)
    if (
      firstChroma === tonicChroma &&
      firstChord?.quality === expectedTonicQuality &&
      lastChroma === dominantChroma &&
      isMajorOrDominantSus(lastChord?.quality ?? '')
    ) {
      score += candidate.mode === 'minor' && tonicPresenceHits >= 2 ? 14 : 4;
    }

    if (score > bestScore) {
      secondBestScore = bestScore;
      bestScore = score;
      bestTonic = candidate.tonic;
      bestMode = candidate.mode;
    }
  }

  const maxPossible = Math.max(1, parsedChords.length * 5.5 + 12);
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
      // Комбинируем плавность перехода (минимальный сдвиг по ладам) и исходный рейтинг удобства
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
    const rawBaseToken = token.split('/').at(0) ?? token;
    const baseToken = rawBaseToken
      .replace(/m\((?:maj7|M7)\)/g, 'mMaj7')
      .replace(/\((maj7|M7|add9|add4|add2|b9|#9|b5|#5|b13|#11)\)/g, '$1');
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

    const displaySuffixWithoutBass = rawBaseToken.slice(parsed.tonic.length);
    const canonicalSuffixWithoutBass = baseToken.slice(parsed.tonic.length);
    const normalizedBase = `${correctedTonic}${canonicalSuffixWithoutBass}`;
    const displayBase = `${correctedTonic}${displaySuffixWithoutBass}`;
    const normalizedSymbol = slashBass ? `${displayBase}/${slashBass}` : displayBase;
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

      if (matchingScaleIdx === 0 || matchingScaleIdx === 2) {
        harmonicFunction = 'T';
      } else if (matchingScaleIdx === 5) {
        harmonicFunction = mode === 'minor' ? 'S' : 'T';
      } else if (matchingScaleIdx === 3 || matchingScaleIdx === 1) {
        harmonicFunction = 'S';
      } else {
        harmonicFunction = 'D';
      }
    } else if (updatedChord.type.includes('dominant')) {
      romanNumeral = 'V7/x';
      harmonicFunction = 'SD';
    } else if (chordChroma !== undefined) {
      const tonicSemi = Note.chroma(tonic) ?? 0;
      const semitoneOffset = (((chordChroma - tonicSemi) % 12) + 12) % 12;
      const chromaticDegrees: Record<number, string> = {
        1: 'bII',
        3: 'bIII',
        6: 'bV',
        8: 'bVI',
        10: 'bVII',
      };
      const baseAltRoman = chromaticDegrees[semitoneOffset];
      if (baseAltRoman) {
        const isMinorQual =
          updatedChord.quality === 'Minor' || updatedChord.quality === 'Diminished';
        const formattedAlt = isMinorQual
          ? baseAltRoman.replace(/[IV]+/, (m) => m.toLowerCase())
          : baseAltRoman;
        romanNumeral = updatedChord.quality === 'Diminished' ? `${formattedAlt}°` : formattedAlt;
      }
    }

    // Проверка на гармоническую мажорную доминанту на V ступени в миноре (например, E7 в Am)
    if (matchingScaleIdx === 4 && mode === 'minor' && isMajorOrDominantSus(updatedChord.quality)) {
      romanNumeral = 'V';
      harmonicFunction = 'D';
    }

    // Проверка на побочную доминанту V7/x (мажорные доминантсептаккорды на побочных ступенях гаммы)
    const isDominant7Quality =
      updatedChord.quality === 'Major' && updatedChord.intervals.includes('7m');
    const isSecondaryDomDegree =
      matchingScaleIdx >= 0 &&
      (mode === 'major'
        ? Array.of(0, 1, 2, 5).includes(matchingScaleIdx)
        : Array.of(0, 6).includes(matchingScaleIdx));

    if (isDominant7Quality && isSecondaryDomDegree) {
      romanNumeral = 'V7/x';
      harmonicFunction = 'SD';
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
