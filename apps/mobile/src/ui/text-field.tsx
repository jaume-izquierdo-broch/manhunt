import { type Ref, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
} from 'react-native';
import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { radius, spacing, typography } from './theme';
import { useThemeColors } from './use-theme';
import { useTranslation } from 'react-i18next';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  /** Red like an error, for when the message is shown somewhere else. */
  invalid?: boolean;
  /** Shown inside the field, on the left. */
  icon?: IconName;
  ref?: Ref<TextInputInstance>;
}

const GLOW = 4;

/**
 * A labelled input. While focused it gets a red border and a soft ring around
 * it. A password field (`secureTextEntry`) has an eye to show what was typed.
 */
export function TextField({
  label,
  error,
  invalid,
  icon,
  secureTextEntry,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const c = useThemeColors();
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const accent = error || invalid ? 'danger' : focused ? 'primary' : null;

  return (
    <View style={styles.container}>
      <AppText variant="eyebrow" tone="muted">
        {label.toUpperCase()}
      </AppText>
      <View
        style={[
          styles.glow,
          {
            borderColor: focused
              ? `${c[accent ?? 'primary']}33`
              : 'transparent',
          },
        ]}
      >
        <View
          style={[
            styles.field,
            {
              backgroundColor: c.surface,
              borderColor: accent ? c[accent] : c.border,
            },
          ]}
        >
          {icon ? (
            <Icon name={icon} size={22} color={accent ?? 'textMuted'} />
          ) : null}
          <TextInput
            accessibilityLabel={label}
            placeholderTextColor={c.textMuted}
            selectionColor={c.primary}
            cursorColor={c.primary}
            secureTextEntry={secureTextEntry && !revealed}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            style={[styles.input, { color: c.text }]}
            {...inputProps}
          />
          {secureTextEntry ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                revealed ? t('common.hidePassword') : t('common.showPassword')
              }
              hitSlop={10}
              onPress={() => setRevealed((r) => !r)}
            >
              <Icon
                name={revealed ? 'eye-off-outline' : 'eye-outline'}
                size={22}
                color="textMuted"
              />
            </Pressable>
          ) : null}
        </View>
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
  container: { gap: spacing.sm },
  // The focus ring sits outside the field without moving it.
  glow: {
    margin: -GLOW,
    borderWidth: GLOW,
    borderRadius: radius.lg + GLOW,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
  },
  input: {
    ...typography.body,
    flex: 1,
    alignSelf: 'stretch',
    paddingVertical: 0,
  },
});
