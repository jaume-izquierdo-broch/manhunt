import { StyleSheet, View } from 'react-native';
import { AppText, type ThemeColors, spacing, useThemeColors } from '@/ui';
import { passwordStrength, type StrengthLevel } from '../password-strength';

const BARS = [1, 2, 3, 4] as const;

const COLOR: Record<StrengthLevel, keyof ThemeColors> = {
  0: 'border',
  1: 'danger',
  2: 'warning',
  3: 'runner',
  4: 'runner',
};

/**
 * Four bars under the sign-up password and a line saying how strong it is,
 * always with the one real rule (8 characters). A validation error takes the
 * line's place, so the rule isn't said twice.
 */
export function PasswordMeter({
  password,
  error,
}: {
  password: string;
  error?: string;
}) {
  const c = useThemeColors();
  const { level, label } = passwordStrength(password);
  const rule = label ? 'at least 8 characters' : 'At least 8 characters';
  const text = error ?? (label ? `${label} · ${rule}` : rule);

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
              {
                backgroundColor: bar <= level ? c[COLOR[level]] : c.border,
              },
            ]}
          />
        ))}
      </View>
      <AppText
        variant="caption"
        tone={error ? 'danger' : 'muted'}
        accessibilityLiveRegion="polite"
      >
        {text}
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
