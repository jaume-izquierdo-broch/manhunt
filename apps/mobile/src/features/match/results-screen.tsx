import {
  EliminationReason,
  type MatchDto,
  MatchStatus,
  type PlayerDto,
  PlayerStatus,
  Team,
} from '@manhunt/types';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useCurrentUser } from '@/features/auth/session.store';
import { goHome } from '@/features/match/match-navigation';
import { useInvalidateCurrentMatch } from '@/features/match/match.queries';
import { countOf, formatDuration } from '@/lib/format';
import {
  AppText,
  Badge,
  Button,
  Card,
  Screen,
  spacing,
  type TextTone,
} from '@/ui';
import { EndMatchButton } from './components/end-match-button';
import { PlayerRow } from './components/player-row';
import { useMatch, useLoadedMatch } from './match.store';
import {
  aliveRunners,
  catchesBy,
  playerName,
  playersOfTeam,
  startedAsRunners,
} from './rules/players';

const TEAM: Record<Team, { name: string; title: string; tone: TextTone }> = {
  [Team.HUNTER]: { name: 'hunters', title: 'Hunters', tone: 'hunter' },
  [Team.RUNNER]: { name: 'runners', title: 'Runners', tone: 'runner' },
};

const ELIMINATED_FOR: Record<EliminationReason, string> = {
  WRONG_CODES: 'too many wrong codes',
  LEFT_AREA: 'left the play area',
};

/**
 * The end of the match: who won, and what happened to each player. A player
 * who is out (eliminated) while the others still play sees only their own
 * result until the match ends; then this screen shows the whole of it.
 */
export function ResultsScreen() {
  const userId = useCurrentUser().user.id;
  const myTeam = useMatch((s) => s.me?.team);
  const match = useLoadedMatch();
  const router = useRouter();
  const invalidateCurrentMatch = useInvalidateCurrentMatch();

  const backHome = () => {
    void invalidateCurrentMatch();
    goHome(router);
  };
  const footer = <Button title="Back to home" onPress={backHome} />;

  if (match.status !== MatchStatus.FINISHED) {
    const me = match.players.find((p) => p.userId === userId);
    return (
      <Screen scroll edges={['top', 'bottom']} footer={footer}>
        <Card>
          <AppText variant="title" tone="danger" center>
            {"You're out"}
          </AppText>
          <AppText center tone="muted">
            {me ? myOutcome(match, me) : ''}
          </AppText>
        </Card>
        <AppText center tone="muted">
          {"The match is still going. You'll see who won here when it ends."}
        </AppText>
        {/* Out of the game, but still the one who can call it off. */}
        {match.hostId === userId ? (
          <View style={styles.center}>
            <EndMatchButton matchId={match.id} />
          </View>
        ) : null}
      </Screen>
    );
  }

  const result = verdict(match, myTeam);
  return (
    <Screen scroll edges={['top', 'bottom']} footer={footer}>
      <Card>
        <AppText variant="title" tone={result.tone} center>
          {result.title}
        </AppText>
        {result.team ? (
          <AppText variant="subtitle" tone={result.team.tone} center>
            {result.team.text}
          </AppText>
        ) : null}
        <AppText center tone="muted">
          {result.why}
        </AppText>
      </Card>

      {[Team.HUNTER, Team.RUNNER].map((team) => (
        <Card key={team}>
          <View style={styles.teamHeader}>
            <AppText variant="label" tone={TEAM[team].tone}>
              {TEAM[team].title}
            </AppText>
            {match.winnerTeam === team ? (
              <Badge
                label="Winners"
                tone={team === Team.HUNTER ? 'hunter' : 'runner'}
              />
            ) : null}
          </View>
          {playersOfTeam(match, team).map((player) => (
            <PlayerRow
              key={player.userId}
              player={player}
              isMe={player.userId === userId}
              isHost={player.userId === match.hostId}
              detail={outcome(match, player)}
            />
          ))}
        </Card>
      ))}
    </Screen>
  );
}

interface Verdict {
  title: string;
  tone: TextTone;
  team: { text: string; tone: TextTone } | null;
  why: string;
}

/** Whether I won, which team won, and why the match ended. */
function verdict(match: MatchDto, myTeam: Team | undefined): Verdict {
  const winner = match.winnerTeam;
  if (!winner) {
    return {
      title: 'Match ended',
      tone: 'default',
      team: null,
      why: 'The host ended the match early. Nobody wins.',
    };
  }
  const won = myTeam === winner;
  return {
    title: won ? 'You win! 🎉' : 'You lose',
    tone: won ? TEAM[winner].tone : 'danger',
    team: { text: `The ${TEAM[winner].name} win`, tone: TEAM[winner].tone },
    why: whyItEnded(match, winner),
  };
}

function whyItEnded(match: MatchDto, winner: Team): string {
  const hunt = huntTime(match, match.endedAt);
  const after = hunt ? ` after ${hunt} of hunt` : '';
  if (winner === Team.HUNTER) {
    const allCaught = startedAsRunners(match).every((p) => p.caughtBy);
    return allCaught
      ? `Every runner was caught${after}.`
      : `No runner is left in the game${after}.`;
  }
  const huntersLeft = playersOfTeam(match, Team.HUNTER).some(
    (p) => p.status === PlayerStatus.ALIVE,
  );
  if (!huntersLeft) return `No hunter is left in the game${after}.`;
  return `Time ran out with ${countOf(aliveRunners(match).length, 'runner')} still free.`;
}

/** "Caught by hal · 2 catches", "Survived", "Out: left the play area"… */
function outcome(match: MatchDto, player: PlayerDto): string | undefined {
  if (player.eliminatedReason) {
    return `Out: ${ELIMINATED_FOR[player.eliminatedReason]}`;
  }
  if (player.team === Team.RUNNER) {
    return match.winnerTeam ? 'Survived' : 'Not caught';
  }
  const catches = catchesBy(match, player.userId);
  const parts = [
    player.caughtBy && `Caught by ${playerName(match, player.caughtBy)}`,
    catches > 0 && `${catches} ${catches === 1 ? 'catch' : 'catches'}`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

/** Why I'm out, and how long I lasted in the hunt. */
function myOutcome(match: MatchDto, me: PlayerDto): string {
  const why =
    me.eliminatedReason === EliminationReason.WRONG_CODES
      ? 'Too many wrong codes'
      : 'You left the play area and didn’t come back in time';
  const hunt = huntTime(match, me.eliminatedAt);
  return hunt ? `${why} after ${hunt} of hunt.` : `${why}.`;
}

/** How long the hunt had lasted at `at` ("23 min"), or null before it began. */
function huntTime(match: MatchDto, at: string | null): string | null {
  if (!at || !match.hidingEndsAt) return null;
  const seconds = (Date.parse(at) - Date.parse(match.hidingEndsAt)) / 1000;
  if (seconds < 0) return null;
  return formatDuration(
    seconds >= 60 ? Math.round(seconds / 60) * 60 : Math.round(seconds),
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  teamHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
