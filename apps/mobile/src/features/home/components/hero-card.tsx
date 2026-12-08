import { StyleSheet, View } from 'react-native';
import { AppText, Button, radius, spacing, useThemeColors } from '@/ui';
import { Radar } from './radar';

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
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
    >
      <Radar style={styles.radar} />
      <AppText variant="eyebrow" tone="muted">
        READY TO HUNT
      </AppText>
      <AppText variant="display" accessibilityRole="header">
        {'HUNT OR\nBE HUNTED'}
      </AppText>
      <AppText tone="muted">Real-world hide & seek with live pings.</AppText>
      <View style={styles.actions}>
        <Button
          title="Create"
          icon="add"
          accessibilityHint="Creates a match and invites your friends"
          loading={creating}
          onPress={onCreate}
          style={styles.action}
        />
        <Button
          title="Join"
          icon="arrow-forward"
          variant="inverse"
          accessibilityHint="Joins a match with the host's code"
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
  action: { flex: 1, minHeight: 52, borderRadius: radius.lg },
});
