import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_MIN_SCORE,
  checkPassword,
  weakPasswordMessage,
} from '@manhunt/types';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, type ThemeColors, spacing, useThemeColors } from '@/ui';

const BARS = [1, 2, 3, 4] as const;
const LABELS = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'] as const;
const RULE = `at least ${PASSWORD_MIN_LENGTH} characters`;

interface Reading {
  /** Bars lit, 0 to 4. */
  bars: number;
  color: keyof ThemeColors;
  text: string;
}

/** What the meter shows for a password, scored like sign-up scores it. */
function read(password: string, userInputs: string[]): Reading {
  if (!password) {
    return {
      bars: 0,
      color: 'border',
      text: `At least ${PASSWORD_MIN_LENGTH} characters`,
    };
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { bars: 1, color: 'danger', text: `Too short · ${RULE}` };
  }
  const check = checkPassword(password, userInputs);
  const label = LABELS[check.score];
  if (check.score < PASSWORD_MIN_SCORE) {
    // Sign-up will refuse it: say why now.
    return {
      bars: 1,
      color: 'danger',
      text: `${label} · ${weakPasswordMessage(check)}`,
    };
  }
  return {
    bars: check.score,
    color: check.score === PASSWORD_MIN_SCORE ? 'warning' : 'runner',
    text: `${label} · ${RULE}`,
  };
}

/**
 * Four bars under the sign-up password and a line saying how strong it is,
 * with the same check sign-up uses (zxcvbn, counting the username and email).
 * A validation error takes the line's place, so it isn't said twice.
 */
export function PasswordMeter({
  password,
  userInputs,
  error,
}: {
  password: string;
  /** The username and email typed so far: a password built on them is weak. */
  userInputs: string[];
  error?: string;
}) {
  const c = useThemeColors();
  const [username, email] = userInputs;
  const { bars, color, text } = useMemo(
    () => read(password, [username ?? '', email ?? '']),
    [password, username, email],
  );

  return (
    <View style={styles.meter}>
      <View
        style={styles.bars}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {BARS.map((bar) => (
          <View
            key={bar}
            style={[
              styles.bar,
              { backgroundColor: bar <= bars ? c[color] : c.border },
            ]}
          />
        ))}
      </View>
      <AppText
        variant="caption"
        tone={error ? 'danger' : 'muted'}
        accessibilityLiveRegion="polite"
      >
        {error ?? text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  // Tucked under the field, closer to it than to the next one.
  meter: { gap: spacing.sm, marginTop: -spacing.sm },
  bars: { flexDirection: 'row', gap: spacing.sm },
  bar: { flex: 1, height: 4, borderRadius: 2 },
});
