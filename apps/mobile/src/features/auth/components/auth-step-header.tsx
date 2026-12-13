import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  HEADER_SIZE,
  HeaderButton,
  Icon,
  type IconName,
  radius,
  spacing,
  useThemeColors,
} from '@/ui';
import { useTranslation } from 'react-i18next';

/**
 * The top of the screens around signing in (check your email, reset or
 * create a password): a back button when there's somewhere to go back to,
 * an icon in a tinted box, a two-line headline (the second line in red) and
 * a line saying what to do.
 */
export function AuthStepHeader({
  icon,
  title,
  subtitle,
  onBack,
}: {
  icon: IconName;
  title: [string, string];
  subtitle: ReactNode;
  onBack?: () => void;
}) {
  const c = useThemeColors();
  const { t } = useTranslation();
  return (
    <View>
      {/* Without a back button, its room stays: the screens line up. */}
      <View style={styles.back}>
        {onBack ? (
          <HeaderButton
            icon="arrow-back"
            label={t('common.back')}
            onPress={onBack}
          />
        ) : null}
      </View>

      <View
        style={[
          styles.badge,
          // 8-digit hex: "1A" = 10%, "40" = 25% opacity.
          { backgroundColor: `${c.primary}1A`, borderColor: `${c.primary}40` },
        ]}
      >
        <Icon name={icon} size={30} color="primary" />
      </View>

      <View style={styles.intro}>
        <View accessible accessibilityRole="header">
          <AppText variant="display">{title[0].toUpperCase()}</AppText>
          <AppText variant="display" tone="primary">
            {title[1].toUpperCase()}
          </AppText>
        </View>
        <AppText tone="muted" style={styles.subtitle}>
          {subtitle}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', height: HEADER_SIZE, marginTop: spacing.lg },
  badge: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xxl + spacing.md,
  },
  intro: { gap: spacing.md, marginTop: spacing.xl, marginBottom: spacing.sm },
  subtitle: { fontSize: 17, lineHeight: 24 },
});
