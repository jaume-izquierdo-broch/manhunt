import { Alert, Pressable, StyleSheet } from 'react-native';
import { errorMessage } from '@/lib/http/api-error';
import { AppText, Icon, radius, spacing, useThemeColors } from '@/ui';
import { useMatch } from '../match.store';
import { useEndMatch } from '../match.queries';

/** For the host, on the match HUD: calls the match off. Nobody wins. */
export function EndMatchButton({ matchId }: { matchId: string }) {
  const end = useEndMatch(matchId);
  const c = useThemeColors();

  const confirm = () =>
    Alert.alert(
      'End the match?',
      'Nobody wins, and everyone goes to the results.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'End match',
          style: 'destructive',
          onPress: async () => {
            try {
              useMatch.getState().updateMatch(await end.mutateAsync());
            } catch (error) {
              Alert.alert('Could not end the match', errorMessage(error));
            }
          },
        },
      ],
    );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="End match"
      hitSlop={12}
      disabled={end.isPending}
      onPress={confirm}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: `${c.danger}26`, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Icon name="stop-circle-outline" size={14} color="danger" />
      <AppText variant="caption" tone="danger" style={styles.text}>
        End match
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  text: { fontWeight: '700' },
});
