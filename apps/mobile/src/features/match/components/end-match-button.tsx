import { Alert, StyleSheet } from 'react-native';
import { errorMessage } from '@/lib/http/api-error';
import { Button, radius } from '@/ui';
import { useMatch } from '../match.store';
import { useEndMatch } from '../match.queries';

/** Asks the host to confirm, then calls the match off: nobody wins. */
export function useConfirmEndMatch(matchId: string) {
  const end = useEndMatch(matchId);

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

  return { confirm, isPending: end.isPending };
}

/** For the host, when they're out of the game but can still call it off. */
export function EndMatchButton({ matchId }: { matchId: string }) {
  const { confirm, isPending } = useConfirmEndMatch(matchId);

  return (
    <Button
      title="End match"
      variant="danger"
      compact
      loading={isPending}
      onPress={confirm}
      style={styles.pill}
    />
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: radius.pill },
});
