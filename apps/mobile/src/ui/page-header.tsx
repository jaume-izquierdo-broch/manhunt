import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { fonts, radius } from './theme';
import { useThemeColors } from './use-theme';
import { useTranslation } from 'react-i18next';

/** Height of every page header, so screens line up when moving between them. */
export const HEADER_SIZE = 44;

/** The round button used in page headers (back, settings…). */
export function HeaderButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: c.surface,
          borderColor: c.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Icon name={icon} size={22} />
    </Pressable>
  );
}

/**
 * A screen's own header, in place of the native one: something on the left
 * (the back button by default), a big title and an optional action on the right.
 */
export function PageHeader({
  title,
  onBack,
  leading,
  trailing,
}: {
  title: string;
  onBack?: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      {leading ??
        (onBack ? (
          <HeaderButton
            icon="arrow-back"
            label={t('common.back')}
            onPress={onBack}
          />
        ) : null)}
      <AppText
        accessibilityRole="header"
        style={styles.title}
        numberOfLines={1}
      >
        {title.toUpperCase()}
      </AppText>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: HEADER_SIZE,
  },
  button: {
    width: HEADER_SIZE,
    height: HEADER_SIZE,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: 2,
  },
});
