import { type MatchDto, Team } from '@manhunt/types';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useCurrentUser } from '@/features/auth/session.store';
import { LocationAccessNotice } from '@/features/location/location-access-notice';
import { goHome } from '@/features/match/match-navigation';
import { useStartMatch } from '@/features/match/match.queries';
import { errorMessage } from '@/lib/http/api-error';
import { getCurrentPosition } from '@/lib/location/device-location';
import {
  AppText,
  Button,
  Card,
  PageHeader,
  Screen,
  spacing,
  useThemeColors,
} from '@/ui';
import { useMatch, useLoadedMatch } from '@/features/match/match.store';
import {
  hasBalancedTeams,
  playersOfTeam,
} from '@/features/match/rules/players';
import { useServerNow } from '@/features/match/use-server-clock';
import { InviteCodeCard } from './components/invite-code-card';
import { LobbyLocation } from './components/lobby-location';
import { MatchRules } from './components/match-rules';
import { TeamSection } from './components/team-section';
import { WaitingForHost } from './components/waiting-for-host';
import {
  useCloseLobby,
  useKickPlayer,
  useLeaveLobby,
  useSetTeam,
  useUpdateSettings,
} from './lobby.queries';
import { playersNotReady } from './readiness';

const otherTeam = (team: Team) =>
  team === Team.HUNTER ? Team.RUNNER : Team.HUNTER;

/**
 * The lobby: a code to invite players, the teams with who is ready, and the
 * rules. The host edits the rules and starts the match where they stand.
 */
export function LobbyScreen() {
  const userId = useCurrentUser().user.id;
  const match = useLoadedMatch();
  const updateMatch = useMatch((s) => s.updateMatch);
  const clockOffsetMs = useMatch((s) => s.clockOffsetMs);
  const now = useServerNow(clockOffsetMs, 5_000);
  const router = useRouter();
  const c = useThemeColors();
  const isHost = match.hostId === userId;
  const host = match.players.find((p) => p.userId === match.hostId);
  const [locating, setLocating] = useState(false);

  const balanced = hasBalancedTeams(match);
  const notReady = playersNotReady(match, now);

  const setTeam = useSetTeam(match.id);
  const kick = useKickPlayer(match.id);
  const start = useStartMatch(match.id);
  const leave = useLeaveLobby(match.id);
  const close = useCloseLobby(match.id);
  const updateSettings = useUpdateSettings(match.id);

  /** Runs a lobby action and shows the match it returns right away (the socket confirms it later). */
  const runAction = async (
    failureTitle: string,
    action: () => Promise<MatchDto>,
  ) => {
    try {
      updateMatch(await action());
    } catch (error) {
      Alert.alert(failureTitle, errorMessage(error));
    }
  };

  /** The play area is centered where the host is right now. */
  const startHere = async () => {
    setLocating(true);
    try {
      const position =
        useMatch.getState().myPosition ?? (await getCurrentPosition());
      await runAction('Could not start the match', () =>
        start.mutateAsync({
          lat: position.lat,
          lng: position.lng,
          ...(position.accuracy !== null && { accuracy: position.accuracy }),
        }),
      );
    } catch (error) {
      Alert.alert('Could not start the match', errorMessage(error));
    } finally {
      setLocating(false);
    }
  };

  /** Asks for confirmation, runs the action and goes back home. */
  const confirmAndExit = (
    title: string,
    message: string,
    action: () => Promise<unknown>,
  ) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: title,
        style: 'destructive',
        onPress: async () => {
          try {
            await action();
            goHome(router);
          } catch (error) {
            Alert.alert('Something went wrong', errorMessage(error));
          }
        },
      },
    ]);

  // The host closes the lobby for everyone; the others just leave it.
  const exit = isHost ? (
    <Button
      title="Close lobby"
      icon="close"
      variant="dangerSoft"
      compact
      pill
      onPress={() =>
        confirmAndExit('Close lobby', 'Every player will be removed.', () =>
          close.mutateAsync(),
        )
      }
    />
  ) : (
    <Button
      title="Leave"
      icon="log-out-outline"
      variant="dangerSoft"
      compact
      pill
      accessibilityLabel="Leave lobby"
      onPress={() =>
        confirmAndExit('Leave', 'Are you sure you want to leave?', () =>
          leave.mutateAsync(),
        )
      }
    />
  );

  const footer = isHost ? (
    <Button
      title="Start match"
      icon="flag-outline"
      large
      disabled={!balanced || notReady.length > 0}
      loading={locating || start.isPending}
      onPress={() => void startHere()}
    />
  ) : (
    <WaitingForHost hostName={host?.username} />
  );

  return (
    <Screen scroll edges={['top', 'bottom']} footer={footer}>
      {/* Back home keeps you in the lobby: the home links back to it. */}
      <PageHeader title="Lobby" onBack={() => goHome(router)} trailing={exit} />

      <InviteCodeCard code={match.joinCode} />

      <LocationAccessNotice askMessage="Everyone shares their location in the lobby, so the match can start around the host." />

      <View style={styles.section}>
        <AppText variant="eyebrow" tone="muted" accessibilityRole="header">
          {`PLAYERS · ${match.players.length}`}
        </AppText>
        <Card style={styles.teams}>
          {[Team.HUNTER, Team.RUNNER].map((team, i) => (
            <View
              key={team}
              style={[
                styles.team,
                i > 0 && [styles.divider, { borderTopColor: c.border }],
              ]}
            >
              <TeamSection
                team={team}
                players={playersOfTeam(match, team)}
                userId={userId}
                hostId={match.hostId}
                detailOf={(player) => (
                  <LobbyLocation
                    match={match}
                    player={player}
                    now={now}
                    isMe={player.userId === userId}
                  />
                )}
                // Everyone picks their own team; the host can move anyone.
                canSwitch={(player) => isHost || player.userId === userId}
                onSwitchTeam={(player) =>
                  runAction('Could not change the team', () =>
                    setTeam.mutateAsync({
                      userId: player.userId,
                      team: otherTeam(player.team),
                    }),
                  )
                }
                onKick={
                  isHost
                    ? (player) =>
                        runAction('Could not kick the player', () =>
                          kick.mutateAsync(player.userId),
                        )
                    : undefined
                }
              />
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.section}>
        <View style={styles.heading}>
          <AppText variant="eyebrow" tone="muted" accessibilityRole="header">
            RULES
          </AppText>
          <Pressable
            accessibilityRole="link"
            hitSlop={12}
            onPress={() => router.push('/rules')}
          >
            <AppText tone="primary">Full rules</AppText>
          </Pressable>
        </View>
        <MatchRules
          match={match}
          onChange={
            isHost
              ? (settings) =>
                  runAction('Could not change the rules', () =>
                    updateSettings.mutateAsync(settings),
                  )
              : undefined
          }
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  teams: { borderRadius: 28, gap: 0, paddingVertical: spacing.xs },
  team: { paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
});
