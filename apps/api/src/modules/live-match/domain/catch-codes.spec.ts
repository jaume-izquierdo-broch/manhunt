import { CATCH_CODE_LENGTH } from '@manhunt/types';
import { generateCatchCode } from './catch-codes.js';

describe('generateCatchCode', () => {
  it('always has the same number of digits, leading zeros included', () => {
    for (let i = 0; i < 500; i++) {
      expect(generateCatchCode()).toMatch(
        new RegExp(`^\\d{${CATCH_CODE_LENGTH}}$`),
      );
    }
  });
});
