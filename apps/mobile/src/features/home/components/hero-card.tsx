import { StyleSheet, View } from 'react-native';
import { AppText, Button, spacing, useThemeColors } from '@/ui';
import { Radar } from './radar';
import { useTranslation } from 'react-i18next';

/** The top of the home screen without an open match: the pitch and the two ways in. */
export function HeroCard({
  creating,
  onCreate,
  onJoin,
}: {
  creating: boolean;
  onCreate: () => void;
  onJoin: () => void;
}) {
  const c = useThemeColors();
  const { t } = useTranslation();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
    >
      <Radar style={styles.radar} />
      <AppText variant="eyebrow" tone="muted">
        {t('home.hero.eyebrow')}
      </AppText>
      <AppText variant="display" accessibilityRole="header">
        {t('home.hero.title')}
      </AppText>
      <AppText tone="muted">{t('home.hero.subtitle')}</AppText>
      <View style={styles.actions}>
        <Button
          title={t('home.hero.create')}
          icon="add"
          accessibilityHint={t('home.hero.createHint')}
          loading={creating}
          large
          onPress={onCreate}
          style={styles.action}
        />
        <Button
          title={t('home.hero.join')}
          icon="arrow-forward"
          variant="inverse"
          large
          accessibilityHint={t('home.hero.joinHint')}
          onPress={onJoin}
          style={styles.action}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.xl,
    gap: spacing.md,
    overflow: 'hidden',
  },
  // Its center sits near the top-right corner; the card cuts off the rest.
  radar: { position: 'absolute', top: -36, right: -32 },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  action: { flex: 1 },
});
