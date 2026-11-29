import { Alert, StyleSheet } from 'react-native';
import { errorMessage } from '@/lib/http/api-error';
import { Button, radius } from '@/ui';
import { useMatch } from '../match.store';
import { useEndMatch } from '../match.queries';

/** For the host, on the match HUD: calls the match off. Nobody wins. */
export function EndMatchButton({ matchId }: { matchId: string }) {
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

  return (
    <Button
      title="End match"
      variant="danger"
      compact
      loading={end.isPending}
      onPress={confirm}
      style={styles.pill}
    />
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: radius.pill },
});
