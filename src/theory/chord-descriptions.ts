interface RareSuffixDescription {
  ru: string;
  en: string;
}

const RARE_SUFFIX_MAP: Record<string, RareSuffixDescription> = {
  quartal: {
    ru: 'квартаккорд (построен по квартам)',
    en: 'quartal chord (stacked fourths)',
  },
  Mb5: {
    ru: 'мажорное трезвучие с пониженной 5-й (♭5)',
    en: 'major triad flat 5th (♭5)',
  },
  mb6: {
    ru: 'минорное трезвучие с пониженной 6-й (♭6)',
    en: 'minor triad flat 6th (♭6)',
  },
  mb6b9: {
    ru: 'минорное трезвучие с пониженной 6-й и пониженной 9-й (♭6, ♭9)',
    en: 'minor triad flat 6th, flat 9th (♭6, ♭9)',
  },
  mb6M7: {
    ru: 'минорно-мажорный септаккорд с пониженной 6-й (♭6)',
    en: 'minor-major 7th flat 6th (♭6)',
  },
  mMaj7: {
    ru: 'минорно-мажорный септаккорд (m(maj7))',
    en: 'minor-major 7th (m(maj7))',
  },
  mM7: {
    ru: 'минорно-мажорный септаккорд (m(maj7))',
    en: 'minor-major 7th (m(maj7))',
  },
  mMaj9: {
    ru: 'минорно-мажорный нонаккорд (m(maj9))',
    en: 'minor-major 9th (m(maj9))',
  },
  mM9: {
    ru: 'минорно-мажорный нонаккорд (m(maj9))',
    en: 'minor-major 9th (m(maj9))',
  },
  mMaj11: {
    ru: 'минорно-мажорный ундецимаккорд (m(maj11))',
    en: 'minor-major 11th (m(maj11))',
  },
  mMaj13: {
    ru: 'минорно-мажорный терцдецимаккорд (m(maj13))',
    en: 'minor-major 13th (m(maj13))',
  },
  mMaj7b6: {
    ru: 'минорно-мажорный септаккорд с пониженной 6-й (♭6)',
    en: 'minor-major 7th flat 6th (♭6)',
  },
  mMaj9b6: {
    ru: 'минорно-мажорный нонаккорд с пониженной 6-й (♭6)',
    en: 'minor-major 9th flat 6th (♭6)',
  },
  oM7: {
    ru: 'уменьшённый мажорный септаккорд (dim(maj7))',
    en: 'diminished major 7th (dim(maj7))',
  },
  o7M7: {
    ru: 'уменьшённый септаккорд с добавленной большой 7-й (dim7(maj7))',
    en: 'diminished 7th added major 7th (dim7(maj7))',
  },
  sus24: {
    ru: 'аккорд с задержанием 2-й и 4-й (sus2/sus4)',
    en: 'suspended 2nd & 4th chord (sus2/sus4)',
  },
  sus42: {
    ru: 'аккорд с задержанием 2-й и 4-й (sus2/sus4)',
    en: 'suspended 2nd & 4th chord (sus2/sus4)',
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
  '4': {
    ru: 'квартовое трезвучие (1-4-5, sus4)',
    en: 'fourth triad (1-4-5, sus4)',
  },
  '7alt': {
    ru: 'альтерированный доминантсептаккорд',
    en: 'altered dominant 7th',
  },
  alt7: {
    ru: 'альтерированный доминантсептаккорд',
    en: 'altered dominant 7th',
  },
  M7b5: {
    ru: 'большой мажорный септаккорд с пониженной 5-й (♭5)',
    en: 'major 7th flat 5th (♭5)',
  },
  'M7#5': {
    ru: 'большой мажорный септаккорд с повышенной 5-й (♯5)',
    en: 'major 7th sharp 5th (♯5)',
  },
  madd9: {
    ru: 'минорное трезвучие с добавленной 9-й',
    en: 'minor triad with added 9th',
  },
  madd4: {
    ru: 'минорное трезвучие с добавленной 4-й',
    en: 'minor triad with added 4th',
  },
  m11A: {
    ru: 'минорный ундецимаккорд с повышенной 11-й (♯11)',
    en: 'minor 11th sharp 11th (♯11)',
  },
};

/**
 * Возвращает описание редкого аккордового суффикса (quartal, 69, mMaj7b6 и др.) или null.
 */
export function describeRareChordSuffix(rawSuffix: string, locale: 'ru' | 'en'): string | null {
  const entry = RARE_SUFFIX_MAP[rawSuffix];
  if (!entry) return null;
  return locale === 'ru' ? entry.ru : entry.en;
}
