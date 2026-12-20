import { tr } from './tr';
import { en } from './en';
import { Locale, TranslationDictionary, SUPPORTED_LOCALES } from './types';

export type { Locale, TranslationDictionary, LocaleOption } from './types';
export { SUPPORTED_LOCALES };

export const dictionaries: Record<Locale, TranslationDictionary> = {
  tr,
  en,
};

export const DEFAULT_LOCALE: Locale = 'tr';

export function isValidLocale(value: unknown): value is Locale {
  return value === 'tr' || value === 'en';
}

export function getTranslation(locale: Locale): TranslationDictionary {
  return dictionaries[locale] || dictionaries[DEFAULT_LOCALE];
}

export function getDateLocale(locale: Locale): string {
  const found = SUPPORTED_LOCALES.find((opt) => opt.code === locale);
  return found ? found.dateLocale : 'tr-TR';
}
