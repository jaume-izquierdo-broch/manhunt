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
  /** What's wrong with it and what to do, e.g. "This one is too common. Pick something more unique.", or null. */
  warning: string | null;
  /** How to make it stronger, e.g. "Make it stronger: add a couple of unusual words." */
  suggestions: string[];
}

/**
 * What zxcvbn says about a weak password, in our words: each line says what
 * is wrong and what to do about it, so it reads as help, not as a verdict.
 * (zxcvbn picks the line; these only replace its English.)
 */
const feedback = {
  warnings: {
    straightRow: 'Rows of keys are easy to guess. Mix it up a bit.',
    keyPattern:
      'Keyboard patterns are easy to guess. Make it longer and less predictable.',
    simpleRepeat:
      'Repeated characters are easy to guess. Mix in different ones.',
    extendedRepeat:
      'Repeating patterns are easy to guess. Make it more varied.',
    sequences: 'Sequences like "abc" are easy to guess. Mix it up a bit.',
    recentYears: 'Years are easy to guess. Try something less predictable.',
    dates: 'Dates are easy to guess. Try something less predictable.',
    topTen: 'Everyone uses this one. Pick something that is only yours.',
    topHundred: 'Lots of people use this one. Pick something more unique.',
    common: 'This one is too common. Pick something more unique.',
    similarToCommon: 'Too close to a common password. Make it more unique.',
    wordByItself: 'One word is easy to guess. Add a few more to make it safer.',
    namesByThemselves:
      'A name on its own is easy to guess. Add a few more words.',
    commonNames: 'Common names are easy to guess. Add a few more words.',
    userInputs:
      "Don't build it on your username or email. Make it more unique.",
    pwned: 'This password has leaked online. Choose a new one.',
  },
  suggestions: {
    l33t: 'Swapping letters for symbols (like @ for a) barely helps. Add more words instead.',
    reverseWords: 'Reversed words are easy to guess. Try different words.',
    allUppercase: 'Mix capital and lowercase letters to make it safer.',
    capitalization: 'Capitalize more than the first letter to make it safer.',
    dates: 'Skip dates and years linked to you.',
    recentYears: 'Skip recent years.',
    associatedYears: 'Skip years linked to you.',
    sequences: 'Skip sequences like "abc" or "123".',
    repeated: 'Skip repeated words and characters.',
    longerKeyboardPattern:
      'Make it longer and change direction on the keyboard.',
    anotherWord: 'Make it stronger: add a couple of unusual words.',
    useWords: 'Make it stronger: combine a few unrelated words.',
    noNeed: 'No symbols needed: a few random words make a strong password.',
    pwned: 'If you use it anywhere else, change it there too.',
  },
};

/** Said when zxcvbn has nothing more specific. */
const GENERIC_TIP = 'Make it stronger: add a couple of unusual words.';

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
