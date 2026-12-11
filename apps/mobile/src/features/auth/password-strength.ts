/** The API's minimum (`registerSchema` in @manhunt/types). */
export const PASSWORD_MIN_LENGTH = 8;

export type StrengthLevel = 0 | 1 | 2 | 3 | 4;

export interface PasswordStrength {
  /** How many of the four bars light up; 0 while the field is empty. */
  level: StrengthLevel;
  /** "Too short", "Weak", "Fair", "Good", "Strong", or null while empty. */
  label: string | null;
}

const LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'] as const;

/** How many kinds of character it mixes: lowercase, uppercase, digits, symbols. */
function variety(password: string) {
  return [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((r) => r.test(password))
    .length;
}

/**
 * A rough guide while typing, not a rule: the API only asks for 8 characters.
 * Long enough is one bar; being long (12+) and mixing kinds of character add
 * the rest.
 */
export function passwordStrength(password: string): PasswordStrength {
  if (!password) return { level: 0, label: null };
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { level: 1, label: 'Too short' };
  }
  const kinds = variety(password);
  const level = Math.min(
    4,
    1 + Number(password.length >= 12) + Number(kinds >= 2) + Number(kinds >= 3),
  ) as StrengthLevel;
  return { level, label: LABELS[level] };
}
