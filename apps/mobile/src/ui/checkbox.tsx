import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './app-text';
import { Icon } from './icon';
import { spacing } from './theme';
import { useThemeColors } from './use-theme';

/**
 * The label is usually plain text. It may also contain inline links (a nested
 * `<AppText onPress>`), and then screen readers need
 * `accessibilityLabel`.
 */
type LabelProps =
  | { label: string; accessibilityLabel?: string }
  | { label: ReactNode; accessibilityLabel: string };

export type CheckboxProps = LabelProps & {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
};

export function Checkbox({
  label,
  accessibilityLabel,
  checked,
  onChange,
  error,
}: CheckboxProps) {
  const c = useThemeColors();
  const toggle = () => onChange(!checked);

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          accessibilityLabel={
            accessibilityLabel ??
            (typeof label === 'string' ? label : undefined)
          }
          onPress={toggle}
          hitSlop={8}
          style={[
            styles.box,
            {
              borderColor: error ? c.danger : checked ? c.primary : c.border,
              backgroundColor: checked ? c.primary : c.surface,
            },
          ]}
        >
          {checked ? (
            <Icon name="checkmark" size={18} color="onPrimary" />
          ) : null}
        </Pressable>
        {/* Tapping the text toggles too; a link nested inside handles its own tap. */}
        <AppText tone="muted" style={styles.label} onPress={toggle}>
          {label}
        </AppText>
      </View>
      {error ? (
        <AppText variant="caption" tone="danger">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  // Long labels wrap; the box stays by their first line.
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  box: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1 },
});
