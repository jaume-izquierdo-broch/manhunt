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
  /** What's wrong with it, e.g. "This is a very common password.", or null. */
  warning: string | null;
  /** How to make it stronger, e.g. "Add more words that are less common." */
  suggestions: string[];
}

/** Words anyone would try first on this app. */
const APP_WORDS = ['manhunt', 'hunter', 'runner'];

// Built on first use: merging the dictionaries takes a moment, and most
// screens (and requests) never check a password.
let estimator: ZxcvbnFactory | undefined;

function getEstimator() {
  estimator ??= new ZxcvbnFactory({
    translations: english.translations,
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
  return (
    warning ??
    suggestions[0] ??
    'Add another word or two. Uncommon words are better.'
  );
}
