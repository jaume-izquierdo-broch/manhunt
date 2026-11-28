// Pure rules for catch codes: no database or network access.
import { CATCH_CODE_LENGTH } from '@manhunt/types';
import { randomInt } from 'node:crypto';

/** Wrong codes a hunter can type for one runner before having to wait. */
export const MAX_WRONG_CODES = 3;
/** How long the wait lasts, counted from the last wrong code. */
export const WRONG_CODES_LOCK_MS = 60_000;

/** A random code of digits, e.g. "0427". */
export function generateCatchCode(): string {
  return String(randomInt(10 ** CATCH_CODE_LENGTH)).padStart(
    CATCH_CODE_LENGTH,
    '0',
  );
}
