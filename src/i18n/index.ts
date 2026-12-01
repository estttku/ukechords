import { enDictionary } from './en';
import { ruDictionary, type TranslationKey } from './ru';

export type SupportedLocale = 'ru' | 'en';

const dictionaries: Record<SupportedLocale, Record<TranslationKey, string>> = {
  ru: ruDictionary,
  en: enDictionary,
};

/**
 * Возвращает переведённую строку по ключу для выбранного языка.
 */
export function translate(locale: SupportedLocale, key: TranslationKey): string {
  const dict = dictionaries[locale];
  return dict[key] ?? key;
}

/**
 * Создаёт объект локализации с методом .t(...) для удобного использования в компонентах.
 */
export function createTranslator(locale: SupportedLocale): {
  locale: SupportedLocale;
  t: (key: TranslationKey) => string;
} {
  return {
    locale,
    t: (key: TranslationKey) => translate(locale, key),
  };
}

export type { TranslationKey };
