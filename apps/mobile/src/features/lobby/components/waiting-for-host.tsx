import { StyleSheet, View } from 'react-native';
import { AppText, Card, spacing, useThemeColors } from '@/ui';

/** What the other players see at the bottom of the lobby, instead of the start button. */
export function WaitingForHost({ hostName }: { hostName?: string }) {
  const c = useThemeColors();
  return (
    <Card style={styles.card}>
      {/* 8-digit hex: "33" = 20% opacity. */}
      <View style={[styles.halo, { backgroundColor: `${c.warning}33` }]}>
        <View style={[styles.dot, { backgroundColor: c.warning }]} />
      </View>
      <AppText tone="muted" style={styles.text}>
        Waiting for{' '}
        <AppText style={styles.host}>{hostName ?? 'the host'}</AppText> to start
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
