import {
  EliminationReason,
  type MatchDto,
  MatchStatus,
  type PlayerDto,
  PlayerStatus,
  Team,
} from '@manhunt/types';
import { useRouter } from 'expo-router';
import { useCurrentUser } from '@/features/auth/session.store';
import { goHome } from '@/features/match/match-navigation';
import { useInvalidateCurrentMatch } from '@/features/match/match.queries';
import { formatDuration } from '@/lib/format';
import { AppText, Button, Card, Screen, type TextTone } from '@/ui';
import { PlayerRow } from './components/player-row';
import { useMatch, useLoadedMatch } from './match.store';
import { playerName, playersOfTeam } from './rules/players';

const HEADLINES: Record<Team | 'none', { title: string; tone: TextTone }> = {
  [Team.HUNTER]: { title: 'Hunters win!', tone: 'hunter' },
  [Team.RUNNER]: { title: 'Runners win!', tone: 'runner' },
  none: { title: 'Match ended', tone: 'default' },
};

const ELIMINATED_FOR: Record<EliminationReason, string> = {
  WRONG_CODES: 'too many wrong codes',
  LEFT_AREA: 'left the play area',
};

/**
 * The end of the match: who won, and what happened to each player. A player
 * who is out while the others still play sees only their own result until
 * the match ends; then this screen shows the whole of it.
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
      <Screen scroll footer={footer}>
        <Card>
          <AppText variant="title" tone="danger" center>
            {me?.status === PlayerStatus.CAUGHT ? 'Caught!' : "You're out"}
          </AppText>
          <AppText center tone="muted">
            {me ? myOutcome(match, me) : ''}
          </AppText>
        </Card>
        <AppText center tone="muted">
          {"The match is still going. You'll see who won here when it ends."}
        </AppText>
      </Screen>
    );
  }

  const winner = match.winnerTeam;
  const myTeamWon = !!winner && myTeam === winner;
  return (
    <Screen scroll footer={footer}>
      <Card>
        <AppText variant="title" tone={HEADLINES[winner ?? 'none'].tone} center>
          {HEADLINES[winner ?? 'none'].title}
        </AppText>
        <AppText center tone="muted">
          {!winner
            ? 'The host ended the match.'
            : myTeamWon
              ? 'Your team won 🎉'
              : 'Better luck next time.'}
        </AppText>
      </Card>

      {[Team.RUNNER, Team.HUNTER].map((team) => (
        <Card key={team}>
          <AppText
            variant="label"
            tone={team === Team.HUNTER ? 'hunter' : 'runner'}
          >
            {team === Team.HUNTER ? 'Hunters' : 'Runners'}
          </AppText>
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

function outcome(match: MatchDto, player: PlayerDto): string | undefined {
  if (player.eliminatedReason) {
    return `Out: ${ELIMINATED_FOR[player.eliminatedReason]}`;
  }
  if (player.team !== Team.RUNNER) return undefined;
  if (player.caughtBy) return `Caught by ${playerName(match, player.caughtBy)}`;
  return match.winnerTeam ? 'Survived' : 'Not caught';
}

/** Why I'm out, and how long I lasted in the hunt. */
function myOutcome(match: MatchDto, me: PlayerDto): string {
  const why = me.caughtBy
    ? `${playerName(match, me.caughtBy)} caught you`
    : me.eliminatedReason === EliminationReason.WRONG_CODES
      ? 'Too many wrong codes'
      : 'You left the play area and didn’t come back in time';
  const outAt = me.caughtAt ?? me.eliminatedAt;
  const lasted =
    outAt && match.hidingEndsAt
      ? (Date.parse(outAt) - Date.parse(match.hidingEndsAt)) / 1000
      : null;
  if (lasted === null || lasted < 0) return `${why}.`;
  const rounded =
    lasted >= 60 ? Math.round(lasted / 60) * 60 : Math.round(lasted);
  return `${why} after ${formatDuration(rounded)} of hunt.`;
}
