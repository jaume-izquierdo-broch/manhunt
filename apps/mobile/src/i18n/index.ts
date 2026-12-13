import {
  DEFAULT_LANGUAGE,
  type Language,
  LANGUAGES,
  matchLanguage,
} from '@manhunt/types';
import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import it from './locales/it.json';
import pt from './locales/pt.json';

export const resources = {
  en: { translation: en },
  es: { translation: es },
  fr: { translation: fr },
  de: { translation: de },
  pt: { translation: pt },
  it: { translation: it },
} satisfies Record<Language, { translation: object }>;

/** Each language in its own words, for the picker. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  pt: 'Português',
  it: 'Italiano',
};

/** The first of the phone's languages that the app comes in, or English. */
export function deviceLanguage(): Language {
  for (const locale of getLocales()) {
    const language = matchLanguage(locale.languageTag);
    if (language) return language;
  }
  return DEFAULT_LANGUAGE;
}

/** The app's translations: `t` in components (useTranslation), `i18n.t` elsewhere. */
export const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: LANGUAGES,
  // Resources are bundled: ready before the first render.
  initAsync: false,
  // React already escapes text.
  interpolation: { escapeValue: false },
});

/** The language the app is in right now. */
export const currentLanguage = () =>
  (matchLanguage(i18n.language) ?? DEFAULT_LANGUAGE) satisfies Language;
