import { MatchStatus, PlayerStatus } from '@manhunt/types';
import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { Alert, BackHandler } from 'react-native';
import { LobbyScreen } from '@/features/lobby/lobby-screen';
import { goHome } from '@/features/match/match-navigation';
import { useSetCurrentMatch } from '@/features/match/match.queries';
import { useRealtime } from '@/features/realtime/realtime.store';
import { Banner, Button, LoadingView, Screen } from '@/ui';
import { useMatch } from './match.store';
import { PlayScreen } from './play-screen';
import { ResultsScreen } from './results-screen';
import { useLocationTracking } from './use-location-tracking';
import { useMatchConnection } from './use-match-connection';
import { i18n } from '@/i18n';
import { useTranslation } from 'react-i18next';

const isLive = (status: MatchStatus) =>
  status === MatchStatus.HIDING || status === MatchStatus.ACTIVE;

/**
 * The screen of one match. While it's open it stays connected to the match and
 * tracks the GPS; it shows the lobby, the match or the results based on the
 * status. A player who is out sees their own result straight away.
 *
 * There's no way back home while the match is open: you leave the lobby, or
 * wait for the match to end.
 */
export function MatchScreen({ matchId }: { matchId: string }) {
  const { t } = useTranslation();
  useMatchConnection(matchId);
  useLocationTracking();

  const status = useMatch((s) => s.match?.status);
  const error = useMatch((s) => s.error);
  const closed = useMatch((s) => s.closed);
  // Eliminated: they see their own result while the others play on.
  const out = useMatch((s) => !!s.me && s.me.status !== PlayerStatus.ALIVE);
  const connected = useRealtime((s) => s.status === 'connected');
  const router = useRouter();
  const setCurrentMatch = useSetCurrentMatch();

  // Android's back button doesn't leave the match: home would send you back.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  const onClosed = useEffectEvent(() => {
    // Cleared first, or the home would send you back to the closed match.
    setCurrentMatch(null);
    goHome(router);
    Alert.alert(i18n.t('match.closed.title'), i18n.t('match.closed.message'));
  });
  useEffect(() => {
    if (closed) onClosed();
  }, [closed]);

  if (!status) {
    return error ? (
      <Screen
        edges={['top', 'bottom']}
        footer={
          <Button
            title={t('match.backHome')}
            onPress={() => {
              // The match is gone (or not mine): don't let the home send me back.
              setCurrentMatch(null);
              goHome(router);
            }}
          />
        }
      >
        <Banner tone="danger" message={error} />
      </Screen>
    ) : (
      <LoadingView
        message={connected ? t('match.loading') : t('match.connecting')}
      />
    );
  }

  return (
    <>
      {status === MatchStatus.LOBBY ? <LobbyScreen /> : null}
      {isLive(status) && !out ? <PlayScreen /> : null}
      {status === MatchStatus.FINISHED || (isLive(status) && out) ? (
        <ResultsScreen />
      ) : null}
    </>
  );
}
