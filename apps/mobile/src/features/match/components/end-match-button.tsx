import { Alert, StyleSheet } from 'react-native';
import { errorMessage } from '@/lib/http/api-error';
import { Button, radius } from '@/ui';
import { useMatch } from '../match.store';
import { useEndMatch } from '../match.queries';
import { i18n } from '@/i18n';
import { useTranslation } from 'react-i18next';

/** Asks the host to confirm, then calls the match off: nobody wins. */
export function useConfirmEndMatch(matchId: string) {
  const end = useEndMatch(matchId);

  const confirm = () =>
    Alert.alert(
      i18n.t('match.end.confirmTitle'),
      i18n.t('match.end.confirmMessage'),
      [
        { text: i18n.t('common.cancel'), style: 'cancel' },
        {
          text: i18n.t('match.end.button'),
          style: 'destructive',
          onPress: async () => {
            try {
              useMatch.getState().updateMatch(await end.mutateAsync());
            } catch (error) {
              Alert.alert(i18n.t('match.end.failed'), errorMessage(error));
            }
          },
        },
      ],
    );

  return { confirm, isPending: end.isPending };
}

/** For the host, when they're out of the game but can still call it off. */
export function EndMatchButton({ matchId }: { matchId: string }) {
  const { t } = useTranslation();
  const { confirm, isPending } = useConfirmEndMatch(matchId);

  return (
    <Button
      title={t('match.end.button')}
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
