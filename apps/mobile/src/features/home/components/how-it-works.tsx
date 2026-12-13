import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, IconBadge, fonts, spacing, useThemeColors } from '@/ui';
import { HOW_TO_PLAY } from '../how-to-play';
import { useTranslation } from 'react-i18next';

/** The four steps in one line each, with a link to the full rules. */
export function HowItWorks({ onFullRules }: { onFullRules: () => void }) {
  const c = useThemeColors();
  const { t } = useTranslation();
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <AppText variant="subtitle" accessibilityRole="header">
          {t('home.howItWorks')}
        </AppText>
        <Pressable accessibilityRole="link" hitSlop={12} onPress={onFullRules}>
          <AppText tone="primary">{t('home.fullRules')}</AppText>
        </Pressable>
      </View>
      {HOW_TO_PLAY.map((step, i) => (
        <View
          key={step.id}
          style={[
            styles.step,
            i > 0 && { borderTopColor: c.border, ...styles.divider },
          ]}
        >
          <IconBadge
            name={step.icon}
            color={step.color}
            iconColor={step.iconColor}
            size={44}
            solid
          />
          <View style={styles.text}>
            <AppText style={styles.title}>
              {t(`howToPlay.${step.id}.title`)}
            </AppText>
            <AppText tone="muted">{t(`howToPlay.${step.id}.summary`)}</AppText>
          </View>
          <AppText tone="muted" style={styles.number}>
            {String(i + 1).padStart(2, '0')}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.xs },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: '700', lineHeight: 22 },
  number: {
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: 24,
    opacity: 0.7,
  },
});
