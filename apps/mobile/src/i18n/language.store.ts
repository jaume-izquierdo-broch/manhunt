import type { Language } from '@manhunt/types';
import { matchLanguage } from '@manhunt/types';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { currentLanguage, deviceLanguage, i18n } from './index';

const LANGUAGE_KEY = 'manhunt.language';

interface LanguageStore {
  language: Language;
  /** Picked in Settings. Until then the app follows the phone's language. */
  chosen: boolean;
  /** At startup: the language picked earlier, if any. */
  restore: () => Promise<void>;
  choose: (language: Language) => Promise<void>;
}

export const useLanguage = create<LanguageStore>()((set) => ({
  language: currentLanguage(),
  chosen: false,

  restore: async () => {
    const stored = matchLanguage(
      await SecureStore.getItemAsync(LANGUAGE_KEY).catch(() => null),
    );
    const language = stored ?? deviceLanguage();
    await i18n.changeLanguage(language);
    set({ language, chosen: !!stored });
  },

  choose: async (language) => {
    await i18n.changeLanguage(language);
    set({ language, chosen: true });
    await SecureStore.setItemAsync(LANGUAGE_KEY, language);
  },
}));
