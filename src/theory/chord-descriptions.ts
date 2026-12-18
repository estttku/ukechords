interface RareSuffixDescription {
  ru: string;
  en: string;
}

const RARE_SUFFIX_MAP: Record<string, RareSuffixDescription> = {
  quartal: {
    ru: 'квартаккорд (построен по квартам)',
    en: 'quartal chord (stacked fourths)',
  },
  '7sus4': {
    ru: 'доминантсептаккорд с задержанием 4-й (7sus4)',
    en: 'dominant 7th suspended 4th',
  },
  '7sus2': {
    ru: 'доминантсептаккорд с задержанием 2-й (7sus2)',
    en: 'dominant 7th suspended 2nd',
  },
  maj7sus4: {
    ru: 'большой мажорный септаккорд с задержанием 4-й',
    en: 'major 7th suspended 4th',
  },
  maj7sus2: {
    ru: 'большой мажорный септаккорд с задержанием 2-й',
    en: 'major 7th suspended 2nd',
  },
  '69': {
    ru: 'секстнонаккорд (6/9, без септимы)',
    en: 'six-nine chord (6/9, no 7th)',
  },
  m69: {
    ru: 'минорный секстнонаккорд (m6/9)',
    en: 'minor six-nine chord (m6/9)',
  },
  '7alt': {
    ru: 'альтерированный доминантсептаккорд',
    en: 'altered dominant 7th',
  },
  M7b5: {
    ru: 'большой мажорный септаккорд с пониженной 5-й',
    en: 'major 7th flat 5th',
  },
  'M7#5': {
    ru: 'большой мажорный септаккорд с повышенной 5-й',
    en: 'major 7th sharp 5th',
  },
  madd9: {
    ru: 'минорное трезвучие с добавленной 9-й',
    en: 'minor triad with added 9th',
  },
  madd4: {
    ru: 'минорное трезвучие с добавленной 4-й',
    en: 'minor triad with added 4th',
  },
  mb6: {
    ru: 'минорное трезвучие с малой секстой',
    en: 'minor triad with flat 6th',
  },
};

/**
 * Возвращает описание редкого аккордового суффикса (quartal, 69, 7alt и др.) или null.
 */
export function describeRareChordSuffix(rawSuffix: string, locale: 'ru' | 'en'): string | null {
  const entry = RARE_SUFFIX_MAP[rawSuffix];
  if (!entry) return null;
  return locale === 'ru' ? entry.ru : entry.en;
}
