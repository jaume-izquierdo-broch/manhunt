import 'i18next';
import type en from './locales/en.json';

// Keys are checked against the English file: a missing or misspelled key fails tsc.
declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}
