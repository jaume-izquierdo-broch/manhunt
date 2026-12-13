import { StyleSheet, View } from 'react-native';
import { AppText, Card, spacing, useThemeColors } from '@/ui';
import { Trans, useTranslation } from 'react-i18next';

/** What the other players see at the bottom of the lobby, instead of the start button. */
export function WaitingForHost({ hostName }: { hostName?: string }) {
  const c = useThemeColors();
  const { t } = useTranslation();
  return (
    <Card style={styles.card}>
      {/* 8-digit hex: "33" = 20% opacity. */}
      <View style={[styles.halo, { backgroundColor: `${c.text}26` }]}>
        <View style={[styles.dot, { backgroundColor: c.text }]} />
      </View>
      <AppText tone="muted" style={styles.text}>
        <Trans
          i18nKey="lobby.waitingForHost"
          values={{ name: hostName ?? t('lobby.theHost') }}
          components={{ host: <AppText style={styles.host} /> }}
        />
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingVertical: spacing.md,
  },
  halo: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: { flexShrink: 1, fontSize: 17, lineHeight: 22 },
  host: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
});
