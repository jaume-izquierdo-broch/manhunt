import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as common from '@zxcvbn-ts/language-common';
import * as english from '@zxcvbn-ts/language-en';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** zxcvbn scores from 0 to 4; sign-up accepts 3 ("good") and up. */
export const PASSWORD_MIN_SCORE = 3;

export type PasswordScore = 0 | 1 | 2 | 3 | 4;

export interface PasswordCheck {
  score: PasswordScore;
  /** What's wrong with it and what to do, as a translation key ("password.warnings.common"), or null. */
  warning: string | null;
  /** How to make it stronger, as translation keys ("password.suggestions.anotherWord"). */
  suggestions: string[];
}

/** zxcvbn's feedback for a weak password, by kind: what is wrong, and what to do. */
const WARNINGS = [
  'straightRow',
  'keyPattern',
  'simpleRepeat',
  'extendedRepeat',
  'sequences',
  'recentYears',
  'dates',
  'topTen',
  'topHundred',
  'common',
  'similarToCommon',
  'wordByItself',
  'namesByThemselves',
  'commonNames',
  'userInputs',
  'pwned',
] as const;
const SUGGESTIONS = [
  'l33t',
  'reverseWords',
  'allUppercase',
  'capitalization',
  'dates',
  'recentYears',
  'associatedYears',
  'sequences',
  'repeated',
  'longerKeyboardPattern',
  'anotherWord',
  'useWords',
  'noNeed',
  'pwned',
] as const;

/**
 * zxcvbn writes its feedback from a table of texts; ours holds keys instead,
 * so the app can word each line in the player's language
 * (`password.warnings.<key>` / `password.suggestions.<key>`).
 */
const keysFor = <K extends string>(keys: readonly K[], prefix: string) =>
  Object.fromEntries(keys.map((k) => [k, `${prefix}.${k}`])) as Record<
    K,
    string
  >;
const feedback = {
  warnings: keysFor(WARNINGS, 'password.warnings'),
  suggestions: keysFor(SUGGESTIONS, 'password.suggestions'),
};

/** Said when zxcvbn has nothing more specific. */
const GENERIC_TIP = 'password.suggestions.anotherWord';

/** Words anyone would try first on this app. */
const APP_WORDS = ['manhunt', 'hunter', 'runner'];

// Built on first use: merging the dictionaries takes a moment, and most
// screens (and requests) never check a password.
let estimator: ZxcvbnFactory | undefined;

function getEstimator() {
  estimator ??= new ZxcvbnFactory({
    translations: { ...english.translations, ...feedback },
    graphs: common.adjacencyGraphs,
    dictionary: { ...common.dictionary, ...english.dictionary },
  });
  return estimator;
}

/**
 * How hard the password is to guess, with zxcvbn: it knows common and leaked
 * passwords, words, names, dates, keyboard runs and l33t swaps, instead of
 * counting digits and symbols. `userInputs` (the username, the email) count
 * as easy to guess too, and so do the app's own words.
 */
export function checkPassword(
  password: string,
  userInputs: string[] = [],
): PasswordCheck {
  // Long inputs make zxcvbn slow; nobody types more than the maximum anyway.
  const { score, feedback } = getEstimator().check(
    password.slice(0, PASSWORD_MAX_LENGTH),
    [...APP_WORDS, ...userInputs.filter(Boolean)],
  );
  return {
    score: score as PasswordScore,
    warning: feedback.warning || null,
    suggestions: feedback.suggestions,
  };
}

/**
 * What to change in a password that's too easy to guess: zxcvbn's warning or
 * tip for this one, or a general tip when it has none.
 */
export function weakPasswordMessage({ warning, suggestions }: PasswordCheck) {
  return warning ?? suggestions[0] ?? GENERIC_TIP;
}
