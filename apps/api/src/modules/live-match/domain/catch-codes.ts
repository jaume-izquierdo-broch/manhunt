// Pure rules for catch codes: no database or network access.
import { CATCH_CODE_LENGTH } from '@manhunt/types';
import { randomInt } from 'node:crypto';

/** A random code of digits, e.g. "0427". */
export function generateCatchCode(): string {
  return String(randomInt(10 ** CATCH_CODE_LENGTH)).padStart(
    CATCH_CODE_LENGTH,
    '0',
  );
}
