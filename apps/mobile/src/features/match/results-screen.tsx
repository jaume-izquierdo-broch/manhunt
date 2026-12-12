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
import { useSetCurrentMatch } from '@/features/match/match.queries';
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
import { useLoadedMatch } from './match.store';
import {
  aliveRunners,
  catchesBy,
  playerName,
  playersOfTeam,
  startedAsHunters,
  startedAsRunners,
} from './rules/players';

const TEAM: Record<Team, { name: string; title: string; tone: TextTone }> = {
  [Team.HUNTER]: { name: 'hunters', title: 'Hunters', tone: 'hunter' },
  [Team.RUNNER]: { name: 'runners', title: 'Runners', tone: 'runner' },
};

const ELIMINATED_FOR: Record<EliminationReason, string> = {
  WRONG_CODES: 'too many wrong codes',
  LEFT_AREA: 'left the play area',
  LEFT_MATCH: 'left the match',
};

/**
 * The end of the match: who won, and what happened to each player. A player
 * who is out (eliminated) while the others still play sees only their own
 * result until the match ends; then this screen shows the whole of it.
 */
export function ResultsScreen() {
  const userId = useCurrentUser().user.id;
  const match = useLoadedMatch();
  const router = useRouter();
  const setCurrentMatch = useSetCurrentMatch();

  const backHome = () => {
    // The match is over: no longer the one the home sends you back to.
    setCurrentMatch(null);
    goHome(router);
  };
  const footer = <Button title="Back to home" onPress={backHome} />;

  if (match.status !== MatchStatus.FINISHED) {
    const me = match.players.find((p) => p.userId === userId);
    return (
      // No way home yet: you're still in the match until it ends.
      <Screen scroll edges={['top', 'bottom']}>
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

  const result = headline(match);
  const me = match.players.find((p) => p.userId === userId);
  const teams = [
    { team: Team.HUNTER, players: huntersByCatches(match) },
    { team: Team.RUNNER, players: runnersInOrder(match) },
  ];
  return (
    <Screen scroll edges={['top', 'bottom']} footer={footer}>
      <Card>
        <AppText variant="title" tone={result.tone} center>
          {result.title}
        </AppText>
        <AppText center tone="muted">
          {result.why}
        </AppText>
        {me ? <AppText center>{myStory(match, me)}</AppText> : null}
      </Card>

      {teams.map(({ team, players }) => (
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
          {players.map((player) => (
            <PlayerRow
              key={player.userId}
              player={player}
              isMe={player.userId === userId}
              isHost={player.userId === match.hostId}
              detail={story(match, player)}
            />
          ))}
        </Card>
      ))}
    </Screen>
  );
}

/** Which team won, and why the match ended. */
function headline(match: MatchDto): {
  title: string;
  tone: TextTone;
  why: string;
} {
  const winner = match.winnerTeam;
  if (!winner) {
    return {
      title: 'Match ended',
      tone: 'default',
      why: 'The host ended it early: nobody wins.',
    };
  }
  return {
    title: `The ${TEAM[winner].name} win`,
    tone: 'warning',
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

/** The hunters from the start, most catches first; anyone out goes last. */
function huntersByCatches(match: MatchDto): PlayerDto[] {
  const score = (p: PlayerDto) =>
    p.eliminatedReason ? -1 : catchesBy(match, p.userId);
  return startedAsHunters(match).sort((a, b) => score(b) - score(a));
}

/** Everyone who started running: the free ones, then the caught ones in order, then anyone out. */
function runnersInOrder(match: MatchDto): PlayerDto[] {
  const rank = (p: PlayerDto) =>
    p.eliminatedReason
      ? Number.MAX_SAFE_INTEGER
      : p.caughtAt
        ? Date.parse(p.caughtAt)
        : 0;
  return startedAsRunners(match).sort((a, b) => rank(a) - rank(b));
}

const catchesText = (n: number) => `${n} ${n === 1 ? 'catch' : 'catches'}`;

/** Under each player: "Survived", "Caught by hal after 12 min · 1 catch", "Left the play area"… */
function story(match: MatchDto, player: PlayerDto): string {
  if (player.eliminatedReason) {
    // The "Out" badge is already next to the name.
    const reason = ELIMINATED_FOR[player.eliminatedReason];
    return reason.charAt(0).toUpperCase() + reason.slice(1);
  }
  const catches = catchesBy(match, player.userId);
  if (player.caughtBy) {
    const hunt = huntTime(match, player.caughtAt);
    const caught = `Caught by ${playerName(match, player.caughtBy)}${hunt ? ` after ${hunt}` : ''}`;
    return catches > 0 ? `${caught} · ${catchesText(catches)}` : caught;
  }
  if (player.team === Team.RUNNER) {
    return match.winnerTeam ? 'Survived' : 'Still free';
  }
  return catches > 0 ? catchesText(catches) : 'No catches';
}

/** My own match in one line, whatever the team result. */
function myStory(match: MatchDto, me: PlayerDto): string {
  if (me.eliminatedReason) {
    return `You were out: ${ELIMINATED_FOR[me.eliminatedReason]}.`;
  }
  const catches = catchesBy(match, me.userId);
  const caughtRunners = countOf(catches, 'runner');
  if (me.caughtBy) {
    const hunt = huntTime(match, me.caughtAt);
    const caught = `${playerName(match, me.caughtBy)} caught you${hunt ? ` after ${hunt}` : ''}`;
    return catches > 0
      ? `${caught}; then you caught ${caughtRunners}.`
      : `${caught}.`;
  }
  if (me.team === Team.RUNNER) {
    return match.winnerTeam
      ? 'You stayed free until the end.'
      : 'You were still free.';
  }
  return catches > 0
    ? `You caught ${caughtRunners}.`
    : "You didn't catch anyone.";
}

/** Why I'm out, and how long I lasted in the hunt. */
function myOutcome(match: MatchDto, me: PlayerDto): string {
  const why = {
    [EliminationReason.WRONG_CODES]: 'Too many wrong codes',
    [EliminationReason.LEFT_AREA]:
      'You left the play area and didn’t come back in time',
    [EliminationReason.LEFT_MATCH]: 'You left the match',
  }[me.eliminatedReason ?? EliminationReason.LEFT_AREA];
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
