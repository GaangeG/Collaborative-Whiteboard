import { create } from 'zustand';
import {
  DEFAULT_LOCALE,
  Locale,
  TranslationDictionary,
  getDateLocale,
  getTranslation,
  isValidLocale,
} from '@/i18n';

const LANGUAGE_STORAGE_KEY = 'atelier_board_language_v1';

interface LanguageState {
  locale: Locale;
  isHydrated: boolean;
  setLocale: (locale: Locale) => void;
  hydrateLocale: () => void;
}

function applyDocumentLanguage(locale: Locale) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  const t = getTranslation(locale);
  document.title = t.meta.title;
}

export const useLanguageStore = create<LanguageState>((set) => ({
  locale: DEFAULT_LOCALE,
  isHydrated: false,

  setLocale: (locale) => {
    if (!isValidLocale(locale)) return;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, locale);
      } catch {
        // Ignore storage quota / private mode errors
      }
    }
    applyDocumentLanguage(locale);
    set({ locale, isHydrated: true });
  },

  hydrateLocale: () => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isValidLocale(saved)) {
        applyDocumentLanguage(saved);
        set({ locale: saved, isHydrated: true });
        return;
      }
    } catch {
      // Ignore storage access errors
    }
    applyDocumentLanguage(DEFAULT_LOCALE);
    set({ isHydrated: true });
  },
}));

export function getCurrentLocale(): Locale {
  return useLanguageStore.getState().locale;
}

export function getCurrentTranslation(): TranslationDictionary {
  return getTranslation(useLanguageStore.getState().locale);
}

export function useTranslation() {
  const locale = useLanguageStore((state) => state.locale);
  const setLocale = useLanguageStore((state) => state.setLocale);
  const t = getTranslation(locale);
  const dateLocale = getDateLocale(locale);
  return { locale, setLocale, t, dateLocale };
}
