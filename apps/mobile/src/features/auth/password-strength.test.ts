import { passwordStrength } from './password-strength';

describe('passwordStrength', () => {
  it('says nothing while empty', () => {
    expect(passwordStrength('')).toEqual({ level: 0, label: null });
  });

  it('is too short under 8 characters', () => {
    expect(passwordStrength('Ab1!xyz')).toEqual({
      level: 1,
      label: 'Too short',
    });
  });

  it('grows with length and with mixed kinds of character', () => {
    expect(passwordStrength('abcdefgh').label).toBe('Weak');
    expect(passwordStrength('abcdefg1').label).toBe('Fair');
    expect(passwordStrength('abcdefghijk1').label).toBe('Good');
    expect(passwordStrength('Abcdefg1').label).toBe('Good');
    expect(passwordStrength('Abcdefghijk1').label).toBe('Strong');
  });
});
