import { Chord, Note, Progression } from '@tonaljs/tonal';
import { describeRareChordSuffix } from './chord-descriptions';
import { generateChordVoicings } from './chord-generator';
import { getNoteAtFret, getNoteMidiCached } from './fretboard-math';

/**
 * Возвращает 2–3 музыкально грамотные гармонические замены для аккорда.
 */
export function getHarmonicSubstitutions(chordSymbol: string): string[] {
  const base = chordSymbol.split('/').at(0) ?? chordSymbol;
  const parsed = Chord.get(base);
  if (parsed.empty || !parsed.tonic) {
    return [];
  }

  const root = parsed.tonic;
  const results: string[] = [];

  if (parsed.quality === 'Major' && !base.includes('7')) {
    results.push(`${root}maj7`, `${root}add9`, `${root}6`);
  } else if (parsed.quality === 'Minor' && !base.includes('7')) {
    results.push(`${root}m7`, `${root}m9`, `${root}m6`);
  } else if (parsed.type.includes('dominant')) {
    const tritoneSub = Note.pitchClass(Note.transpose(root, '4A'));
    results.push(`${tritoneSub}7`, `${root}9`, `${root}sus4`);
  } else {
    results.push(`${root}maj7`, `${root}m7`);
  }

  return results.filter((s) => s !== base).slice(0, 3);
}

/**
 * Находит соседние аккорды, которые получаются сдвигом одного пальца на ±1 лад.
 */
export function findOneFingerNeighbors(
  frets: readonly [number, number, number, number],
  tuningStrings: readonly [string, string, string, string],
  currentSymbol: string,
): Array<{ symbol: string; frets: readonly [number, number, number, number] }> {
  const found: Array<{ symbol: string; frets: readonly [number, number, number, number] }> = [];
  const seenSymbols = new Set<string>(Array.of(currentSymbol));

  for (let s = 0; s < 4; s += 1) {
    const origFret = frets[s] ?? 0;
    if (origFret < 0) continue;

    for (const delta of Array.of(-1, 1)) {
      const nextFret = origFret + delta;
      if (nextFret < 0 || nextFret > 12) continue;

      const candidate = Array.from(frets);
      candidate[s] = nextFret;

      const notesWithMidi: Array<{ pc: string; midi: number }> = [];
      for (let i = 0; i < 4; i += 1) {
        const f = candidate[i] ?? -1;
        const open = tuningStrings[i] ?? 'C4';
        if (f >= 0) {
          const pc = Note.pitchClass(getNoteAtFret(open, f, false));
          const midi = getNoteMidiCached(open) + f;
          if (pc) notesWithMidi.push({ pc, midi });
        }
      }

      notesWithMidi.sort((a, b) => a.midi - b.midi);
      const uniquePcs: string[] = [];
      for (const item of notesWithMidi) {
        if (!uniquePcs.includes(item.pc)) uniquePcs.push(item.pc);
      }

      // Берём только реально играбельный в текущем строе аккорд (отсеиваем EmMaj7no5 и т.п.)
      const detected = Chord.detect(uniquePcs).find(
        (name) =>
          !name.includes('/') &&
          !name.includes('no') &&
          generateChordVoicings(name, tuningStrings, 12).length > 0,
      );
      if (detected && !seenSymbols.has(detected)) {
        seenSymbols.add(detected);
        found.push({
          symbol: detected,
          frets: candidate as unknown as readonly [number, number, number, number],
        });
      }
    }
  }

  return found.slice(0, 4);
}

/**
 * Генерирует аккорды в заданной тональности по списку римских ступеней.
 */
export function buildProgressionFromDegrees(tonic: string, numerals: readonly string[]): string[] {
  return Progression.fromRomanNumerals(tonic, Array.from(numerals));
}

/**
 * Пересчитывает аккорд с учётом установленного каподастра.
 */
export function applyCapoToChord(chordSymbol: string, capoFret: number): string {
  if (capoFret === 0) return chordSymbol;
  const match = chordSymbol.match(/^([A-G][#b]?)(.*)$/);
  if (!match) return chordSymbol;
  const root = match[1] ?? '';
  const suffix = match[2] ?? '';
  const midi = Note.midi(`${root}4`);
  if (midi === null) return chordSymbol;
  const newRoot = Note.pitchClass(Note.fromMidi(midi - capoFret));
  return `${newRoot}${suffix}`;
}

/**
 * Оценивает гармоническое напряжение аккорда (0..100%) по наличию тритонов, септим и альтераций.
 */
export function calculateChordTension(chordSymbol: string): {
  percent: number;
  level: 'low' | 'medium' | 'high';
} {
  const base = chordSymbol.split('/').at(0) ?? chordSymbol;
  const parsed = Chord.get(base);
  if (parsed.empty) {
    return { percent: 20, level: 'low' };
  }

  let score = 20;
  if (parsed.quality === 'Minor') score += 15;
  if (parsed.quality === 'Diminished' || parsed.quality === 'Augmented') score += 45;
  if (parsed.intervals.includes('7m')) score += 25;
  if (parsed.intervals.includes('7M')) score += 18;
  if (parsed.intervals.includes('5d') || parsed.intervals.includes('4A')) score += 30;
  if (parsed.intervals.includes('9m') || parsed.intervals.includes('9A')) score += 25;

  const clamped = Math.min(100, score);
  const level = clamped >= 65 ? 'high' : clamped >= 40 ? 'medium' : 'low';
  return { percent: clamped, level };
}

/**
 * Подбирает проходящий вводный аккорд (вводный уменьшённый или побочную доминанту) к следующему аккорду.
 */
export function suggestPassingChord(nextChordSymbol: string): string | null {
  const base = nextChordSymbol.split('/').at(0) ?? nextChordSymbol;
  const parsed = Chord.get(base);
  if (parsed.empty || !parsed.tonic) {
    return null;
  }

  // Вводный уменьшённый септаккорд на полтона ниже целевого аккорда (vii°7/x)
  const leadingTone = Note.pitchClass(Note.transpose(parsed.tonic, '-2m'));
  return leadingTone ? `${leadingTone}dim7` : null;
}

/**
 * Возвращает человекочитаемую расшифровку музыкального интервала для всплывающей подсказки.
 */
export function describeIntervalLabel(intervalCode: string, locale: 'ru' | 'en'): string {
  const mapRu: Record<string, string> = {
    '1P': '1P — Чистая прима (Тоника)',
    '2m': '2m — Малая секунда',
    '2M': '2M — Большая секунда (9-я ступень)',
    '3m': '3m — Малая терция (минорное наклонение)',
    '3M': '3M — Большая терция (мажорное наклонение)',
    '4P': '4P — Чистая кварта (sus4)',
    '4A': '4A — Увеличенная кварта (тритон)',
    '5d': '5d — Уменьшённая квинта (тритон)',
    '5P': '5P — Чистая квинта',
    '5A': '5A — Увеличенная квинта',
    '6m': '6m — Малая секста',
    '6M': '6M — Большая секста',
    '7m': '7m — Малая септима',
    '7M': '7M — Большая септима',
    '8P': '8P — Чистая октава',
    '9M': '9M — Большая нона',
  };
  const mapEn: Record<string, string> = {
    '1P': '1P — Perfect Unison (Root)',
    '2m': '2m — Minor 2nd',
    '2M': '2M — Major 2nd (9th)',
    '3m': '3m — Minor 3rd (minor quality)',
    '3M': '3M — Major 3rd (major quality)',
    '4P': '4P — Perfect 4th (sus4)',
    '4A': '4A — Augmented 4th (tritone)',
    '5d': '5d — Diminished 5th (tritone)',
    '5P': '5P — Perfect 5th',
    '5A': '5A — Augmented 5th',
    '6m': '6m — Minor 6th',
    '6M': '6M — Major 6th',
    '7m': '7m — Minor 7th',
    '7M': '7M — Major 7th',
    '8P': '8P — Perfect Octave',
    '9M': '9M — Major 9th',
  };
  const dict = locale === 'ru' ? mapRu : mapEn;
  return dict[intervalCode] ?? intervalCode;
}

const NOTE_NAMES_RU: Record<string, string> = {
  C: 'До',
  'C#': 'До♯',
  Db: 'Ре♭',
  D: 'Ре',
  'D#': 'Ре♯',
  Eb: 'Ми♭',
  E: 'Ми',
  F: 'Фа',
  'F#': 'Фа♯',
  Gb: 'Соль♭',
  G: 'Соль',
  'G#': 'Соль♯',
  Ab: 'Ля♭',
  A: 'Ля',
  'A#': 'Ля♯',
  Bb: 'Си♭',
  B: 'Си',
};

function formatNoteLocalized(noteName: string, locale: 'ru' | 'en'): string {
  if (locale === 'en') {
    return noteName.replace(/#/g, '♯').replace(/b/g, '♭');
  }
  return NOTE_NAMES_RU[noteName] ?? noteName.replace(/#/g, '♯').replace(/b/g, '♭');
}

/**
 * Генерирует человекочитаемое полное название аккорда (включая сложные альтерации и слэш-бас) для всплывающей подсказки.
 */
export function describeChordFullName(chordSymbol: string, locale: 'ru' | 'en'): string {
  const parts = chordSymbol.split('/');
  const baseSymbol = parts.at(0) ?? chordSymbol;
  const bassNote = parts.at(1) ?? null;

  const normalizedForTonal = baseSymbol
    .replace(/m\((?:maj7|M7)\)/g, 'mMaj7')
    .replace(/\(([^)]+)\)/g, '$1');

  const parsed = Chord.get(normalizedForTonal);
  if (parsed.empty || !parsed.tonic) {
    return chordSymbol;
  }

  const rootLabel = formatNoteLocalized(parsed.tonic, locale);
  const rawSuffix = baseSymbol.slice(parsed.tonic.length);
  const bassTextEarly = bassNote
    ? locale === 'ru'
      ? ` (с басом ${formatNoteLocalized(bassNote, 'ru')})`
      : ` (over ${formatNoteLocalized(bassNote, 'en')})`
    : '';
  const rareDesc = describeRareChordSuffix(rawSuffix, locale);
  if (rareDesc) {
    return `${rootLabel} ${rareDesc}${bassTextEarly}`;
  }

  let suffix = rawSuffix;

  // Выделяем базовый тип аккорда и модификаторы альтерации
  let baseQualityRu = 'мажорное трезвучие';
  let baseQualityEn = 'major triad';

  if (suffix.startsWith('m7b5') || suffix.startsWith('ø')) {
    baseQualityRu = 'полууменьшённый септаккорд';
    baseQualityEn = 'half-diminished 7th';
    suffix = suffix.replace(/^(m7b5|ø)/, '');
  } else if (suffix.startsWith('dim7') || suffix.startsWith('o7')) {
    baseQualityRu = 'уменьшённый септаккорд';
    baseQualityEn = 'diminished 7th';
    suffix = suffix.replace(/^(dim7|o7)/, '');
  } else if (suffix.startsWith('dim') || suffix.startsWith('o')) {
    baseQualityRu = 'уменьшённое трезвучие';
    baseQualityEn = 'diminished triad';
    suffix = suffix.replace(/^(dim|o)/, '');
  } else if (suffix.startsWith('aug') || suffix.startsWith('+')) {
    baseQualityRu = 'увеличенное трезвучие';
    baseQualityEn = 'augmented triad';
    suffix = suffix.replace(/^(aug|\+)/, '');
  } else if (suffix.startsWith('maj13')) {
    baseQualityRu = 'большой мажорный терцдецимаккорд';
    baseQualityEn = 'major 13th';
    suffix = suffix.slice(5);
  } else if (suffix.startsWith('maj9')) {
    baseQualityRu = 'большой мажорный нонаккорд';
    baseQualityEn = 'major 9th';
    suffix = suffix.slice(4);
  } else if (suffix.startsWith('maj7')) {
    baseQualityRu = 'большой мажорный септаккорд';
    baseQualityEn = 'major 7th';
    suffix = suffix.slice(4);
  } else if (suffix.startsWith('m(maj7)')) {
    baseQualityRu = 'минорный большой септаккорд';
    baseQualityEn = 'minor-major 7th';
    suffix = suffix.slice(7);
  } else if (suffix.startsWith('m11')) {
    baseQualityRu = 'минорный ундецимаккорд';
    baseQualityEn = 'minor 11th';
    suffix = suffix.slice(3);
  } else if (suffix.startsWith('m9')) {
    baseQualityRu = 'минорный нонаккорд';
    baseQualityEn = 'minor 9th';
    suffix = suffix.slice(2);
  } else if (suffix.startsWith('m7')) {
    baseQualityRu = 'малый минорный септаккорд';
    baseQualityEn = 'minor 7th';
    suffix = suffix.slice(2);
  } else if (suffix.startsWith('m6')) {
    baseQualityRu = 'минорный секстаккорд';
    baseQualityEn = 'minor 6th';
    suffix = suffix.slice(2);
  } else if (suffix.startsWith('m')) {
    baseQualityRu = 'минорное трезвучие';
    baseQualityEn = 'minor triad';
    suffix = suffix.slice(1);
  } else if (suffix.startsWith('13')) {
    baseQualityRu = 'доминантовый терцдецимаккорд';
    baseQualityEn = 'dominant 13th';
    suffix = suffix.slice(2);
  } else if (suffix.startsWith('11')) {
    baseQualityRu = 'доминантовый ундецимаккорд';
    baseQualityEn = 'dominant 11th';
    suffix = suffix.slice(2);
  } else if (suffix.startsWith('9')) {
    baseQualityRu = 'доминантовый нонаккорд';
    baseQualityEn = 'dominant 9th';
    suffix = suffix.slice(1);
  } else if (suffix.startsWith('7')) {
    baseQualityRu = 'доминантсептаккорд';
    baseQualityEn = 'dominant 7th';
    suffix = suffix.slice(1);
  } else if (suffix.startsWith('6')) {
    baseQualityRu = 'мажорный секстаккорд';
    baseQualityEn = 'major 6th';
    suffix = suffix.slice(1);
  } else if (suffix === '5') {
    baseQualityRu = 'квинтаккорд (пауэр-аккорд)';
    baseQualityEn = 'power chord (5th)';
    suffix = '';
  }

  // Разбираем оставшиеся альтерации и надстройки (#5, b5, #9, b9, sus4, sus2, add9, add4)
  const modRules: Array<{ regex: RegExp; ru: string; en: string }> = Array.of(
    { regex: /#5|\+5/, ru: 'повышенной 5-й', en: 'sharp 5th' },
    { regex: /b5|-5/, ru: 'пониженной 5-й', en: 'flat 5th' },
    { regex: /#9|\+9/, ru: 'повышенной 9-й', en: 'sharp 9th' },
    { regex: /b9|-9/, ru: 'пониженной 9-й', en: 'flat 9th' },
    { regex: /#11|\+11/, ru: 'повышенной 11-й', en: 'sharp 11th' },
    { regex: /b13|-13/, ru: 'пониженной 13-й', en: 'flat 13th' },
    { regex: /sus4/, ru: 'задержанием 4-й (sus4)', en: 'suspended 4th' },
    { regex: /sus2/, ru: 'задержанием 2-й (sus2)', en: 'suspended 2nd' },
    { regex: /add13/, ru: 'добавленной 13-й (add13)', en: 'added 13th' },
    { regex: /add11/, ru: 'добавленной 11-й (add11)', en: 'added 11th' },
    { regex: /add9/, ru: 'добавленной 9-й (add9)', en: 'added 9th' },
    { regex: /add6/, ru: 'добавленной 6-й (add6)', en: 'added 6th' },
    { regex: /add4/, ru: 'добавленной 4-й (add4)', en: 'added 4th' },
    { regex: /add2/, ru: 'добавленной 2-й (add2)', en: 'added 2nd' },
  );

  const mods: string[] = [];
  for (const rule of modRules) {
    if (rule.regex.test(suffix)) {
      mods.push(locale === 'ru' ? rule.ru : rule.en);
    }
  }

  const modText =
    mods.length > 0 ? (locale === 'ru' ? ` с ${mods.join(', ')}` : ` ${mods.join(', ')}`) : '';

  const bassText = bassNote
    ? locale === 'ru'
      ? ` (с басом ${formatNoteLocalized(bassNote, 'ru')})`
      : ` (over ${formatNoteLocalized(bassNote, 'en')})`
    : '';

  return locale === 'ru'
    ? `${rootLabel} ${baseQualityRu}${modText}${bassText}`
    : `${rootLabel} ${baseQualityEn}${modText}${bassText}`;
}
