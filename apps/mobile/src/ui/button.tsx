import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { radius, spacing, type ThemeColors } from './theme';
import { useThemeColors } from './use-theme';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'ghost'
  | 'hunter'
  | 'runner'
  /** Light, next to a primary button: the second main action. */
  | 'inverse'
  /** Outlined in red: a destructive action that isn't the main one (log out). */
  | 'dangerSoft';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  /** An icon before the title. */
  icon?: IconName;
  style?: ViewStyle;
  accessibilityHint?: string;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  compact = false,
  icon,
  style,
  accessibilityHint,
}: ButtonProps) {
  const c = useThemeColors();
  const inactive = disabled || loading;

  const background = {
    primary: c.primary,
    secondary: c.surfaceAlt,
    danger: c.destructive,
    ghost: 'transparent',
    hunter: c.hunter,
    runner: c.runner,
    inverse: c.text,
    // 8-digit hex: "1F" = 12% opacity.
    dangerSoft: `${c.destructive}1F`,
  }[variant];
  const filled =
    variant !== 'secondary' &&
    variant !== 'ghost' &&
    variant !== 'inverse' &&
    variant !== 'dangerSoft';
  const tone =
    variant === 'inverse'
      ? 'inverse'
      : variant === 'dangerSoft'
        ? 'danger'
        : filled
          ? 'onPrimary'
          : variant === 'ghost'
            ? 'primary'
            : 'default';
  const iconColor = {
    inverse: 'background',
    onPrimary: 'onPrimary',
    primary: 'primary',
    danger: 'danger',
    default: 'text',
  }[tone] as keyof ThemeColors;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        {
          backgroundColor: background,
          ...(variant === 'dangerSoft' && {
            borderWidth: 1,
            borderColor: `${c.destructive}99`,
          }),
          opacity: inactive ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c[iconColor]} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={18} color={iconColor} /> : null}
          <AppText variant="label" tone={tone}>
            {title}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  compact: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
});
