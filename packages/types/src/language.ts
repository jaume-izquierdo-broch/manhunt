import { z } from 'zod';

/**
 * The languages the app and its emails come in. The phone's language picks
 * one; anything else falls back to English.
 */
export const LANGUAGES = ['en', 'es', 'fr', 'de', 'pt', 'it'] as const;
export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'en';

export const languageSchema = z.enum(LANGUAGES);

/** "es-ES", "pt_BR", "FR" -> the language we have for it, or null. */
export function matchLanguage(tag: string | null | undefined): Language | null {
  const code = tag?.toLowerCase().split(/[-_]/)[0];
  return LANGUAGES.find((l) => l === code) ?? null;
}

/** Body of `PATCH /auth/me`. */
export const updateMeSchema = z.object({ language: languageSchema });
export type UpdateMeInput = z.infer<typeof updateMeSchema>;
