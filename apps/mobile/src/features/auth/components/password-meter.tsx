import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_MIN_SCORE,
  checkPassword,
  weakPasswordMessage,
} from '@manhunt/types';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { type TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { validationMessage } from '@/i18n/messages';
import { AppText, type ThemeColors, spacing, useThemeColors } from '@/ui';

const BARS = [1, 2, 3, 4] as const;
const LABELS = ['veryWeak', 'weak', 'fair', 'good', 'strong'] as const;

interface Reading {
  /** Bars lit, 0 to 4. */
  bars: number;
  color: keyof ThemeColors;
  text: string;
}

/**
 * What the meter shows for a password, scored like sign-up scores it. Below
 * the bar sign-up asks for, the line says what to change in this password;
 * the user keeps trying until it's enough.
 */
function read(t: TFunction, password: string, userInputs: string[]): Reading {
  if (!password) {
    return {
      bars: 0,
      color: 'border',
      text: t('password.meter.empty'),
    };
  }
  const check = checkPassword(password, userInputs);
  const label = t(`password.meter.${LABELS[check.score]}`);
  const bars = Math.max(check.score, 1);
  if (check.score < PASSWORD_MIN_SCORE) {
    return {
      bars,
      color: check.score === PASSWORD_MIN_SCORE - 1 ? 'warning' : 'danger',
      text: `${label} · ${validationMessage({ message: weakPasswordMessage(check) })}`,
    };
  }
  // Strong but short is rare: sign-up still needs the minimum length.
  if (password.length < PASSWORD_MIN_LENGTH) {
    return {
      bars,
      color: 'warning',
      text: `${label} · ${t('password.meter.tooShort', { min: PASSWORD_MIN_LENGTH })}`,
    };
  }
  return {
    bars,
    color: 'runner',
    text: `${label} · ${t('password.meter.allSet')}`,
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
  const { t } = useTranslation();
  const [username, email] = userInputs;
  const { bars, color, text } = useMemo(
    () => read(t, password, [username ?? '', email ?? '']),
    [t, password, username, email],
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
