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
  /** Fully rounded, for small actions in a header or next to a row. */
  pill?: boolean;
  /** Taller and rounder: a screen's main action. */
  large?: boolean;
  /** An icon before the title (or after it, with `iconAfter`). */
  icon?: IconName;
  iconAfter?: boolean;
  /** Tinted with this color (text, icon and border), instead of the variant's. */
  tint?: keyof ThemeColors;
  style?: ViewStyle;
  /** Defaults to the title; for when the title alone is ambiguous ("Switch"). */
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  compact = false,
  pill = false,
  large = false,
  icon,
  iconAfter = false,
  tint,
  style,
  accessibilityLabel,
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
  const iconColor = (tint ??
    {
      inverse: 'background',
      onPrimary: 'onPrimary',
      primary: 'primary',
      danger: 'danger',
      default: 'text',
    }[tone]) as keyof ThemeColors;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        pill && styles.pill,
        large && styles.large,
        compact && pill && styles.compactPill,
        {
          backgroundColor: background,
          ...(variant === 'dangerSoft' && {
            borderWidth: 1,
            borderColor: `${c.destructive}99`,
          }),
          ...(variant === 'secondary' && {
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: c.border,
          }),
          ...(tint && {
            // 8-digit hex: "1F" = 12%, "66" = 40% opacity.
            backgroundColor: `${c[tint]}1F`,
            borderWidth: 1,
            borderColor: `${c[tint]}66`,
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
          {icon && !iconAfter ? (
            <Icon name={icon} size={compact ? 16 : 18} color={iconColor} />
          ) : null}
          <AppText
            variant="label"
            tone={tone}
            style={[large && styles.largeTitle, tint && { color: c[tint] }]}
          >
            {title}
          </AppText>
          {icon && iconAfter ? (
            <Icon name={icon} size={compact ? 16 : 18} color={iconColor} />
          ) : null}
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
    gap: 6,
  },
  pill: { borderRadius: radius.pill, minHeight: 40 },
  compactPill: { minHeight: 34 },
  large: { minHeight: 56, borderRadius: radius.lg },
  largeTitle: { fontSize: 17, lineHeight: 22 },
});
