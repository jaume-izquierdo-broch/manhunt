import {
  EliminationReason,
  type MatchDto,
  pingsDuringHunt,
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
  Button,
  Card,
  fonts,
  Icon,
  Screen,
  spacing,
  type TextTone,
  useThemeColors,
} from '@/ui';
import { EndMatchButton } from './components/end-match-button';
import { PlayerRow } from './components/player-row';
import { Stat, Stats } from './components/stats';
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

  const me = match.players.find((p) => p.userId === userId);
  const teams = [
    { team: Team.HUNTER, players: huntersByCatches(match) },
    { team: Team.RUNNER, players: runnersInOrder(match) },
  ];
  const runners = startedAsRunners(match);
  return (
    <Screen scroll edges={['top', 'bottom']} footer={footer}>
      <Verdict match={match} me={me} />

      <Card style={styles.stats}>
        <Stats>
          <Stat
            center
            label="Played"
            accessibilityLabel="Time played"
            value={clock(huntSeconds(match, match.endedAt) ?? 0)}
          />
          <Stat
            center
            label="Caught"
            accessibilityLabel="Runners caught"
            value={
              <>
                {runners.filter((p) => p.caughtBy).length}
                <AppText tone="muted" style={styles.of}>
                  /{runners.length}
                </AppText>
              </>
            }
          />
          <Stat
            center
            label="Pings"
            accessibilityLabel="Pings sent"
            value={String(pingsSent(match))}
          />
        </Stats>
      </Card>

      <Card style={styles.players}>
        {teams.map(({ team, players }) => (
          <View key={team} style={styles.team}>
            <AppText
              variant="label"
              tone={TEAM[team].tone}
              style={styles.eyebrow}
            >
              {TEAM[team].title}
            </AppText>
            {players.map((player) => {
              const line = story(match, player);
              return (
                <PlayerRow
                  key={player.userId}
                  player={player}
                  isMe={player.userId === userId}
                  isHost={player.userId === match.hostId}
                  size={46}
                  caught={!!player.caughtBy && !player.eliminatedReason}
                  detail={
                    <AppText variant="caption" tone={line.tone}>
                      {line.text}
                    </AppText>
                  }
                />
              );
            })}
          </View>
        ))}
      </Card>
    </Screen>
  );
}

/** The top card: the trophy (or a flag if nobody won), who won and why, and my own match in a line. */
function Verdict({ match, me }: { match: MatchDto; me?: PlayerDto }) {
  const c = useThemeColors();
  const result = headline(match);
  const winner = match.winnerTeam;
  const myLine = me ? myStory(match, me) : null;
  const caughtSomeone = !!me && catchesBy(match, me.userId) > 0;
  return (
    <Card style={styles.verdict}>
      <View
        style={[
          styles.medal,
          { backgroundColor: winner ? c.warning : c.surfaceAlt },
        ]}
      >
        <Icon
          name={winner ? 'trophy' : 'flag-outline'}
          size={40}
          color={winner ? 'background' : 'textMuted'}
        />
      </View>
      <AppText accessibilityRole="header" center style={styles.headline}>
        {winner ? (
          <>
            <AppText
              style={[
                styles.headline,
                { color: winner === Team.HUNTER ? c.hunter : c.runner },
              ]}
            >
              {TEAM[winner].title}
            </AppText>
            {' win'}
          </>
        ) : (
          result.title
        )}
      </AppText>
      <AppText center tone="muted" style={styles.why}>
        {result.why}
      </AppText>
      {myLine ? (
        <View style={[styles.divider, { borderTopColor: c.border }]}>
          {caughtSomeone ? (
            <Icon name="hand-left-outline" color="hunter" />
          ) : null}
          <AppText center style={styles.mine}>
            {myLine}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

/** Which team won, and why the match ended. */
function headline(match: MatchDto): { title: string; why: string } {
  const winner = match.winnerTeam;
  if (!winner) {
    return {
      title: 'Match ended',
      why: 'The host ended it early. Nobody wins.',
    };
  }
  return { title: `${TEAM[winner].title} win`, why: whyItEnded(match, winner) };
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

/** The hunters from the start: most catches first; with the same, anyone still in the game goes first. */
function huntersByCatches(match: MatchDto): PlayerDto[] {
  return startedAsHunters(match).sort(
    (a, b) =>
      catchesBy(match, b.userId) - catchesBy(match, a.userId) ||
      Number(!!a.eliminatedReason) - Number(!!b.eliminatedReason),
  );
}

/**
 * Everyone who started running, the best first: the ones who stayed free,
 * then whoever lasted longest before being caught or put out. With the same
 * time, the one who then caught more (as a hunter) goes first.
 */
function runnersInOrder(match: MatchDto): PlayerDto[] {
  const lasted = (p: PlayerDto) => {
    const end = p.caughtAt ?? p.eliminatedAt;
    return end ? Date.parse(end) : Number.MAX_SAFE_INTEGER;
  };
  return startedAsRunners(match).sort(
    (a, b) =>
      lasted(b) - lasted(a) ||
      catchesBy(match, b.userId) - catchesBy(match, a.userId),
  );
}

const catchesText = (n: number) => `${n} ${n === 1 ? 'catch' : 'catches'}`;

/** Under each player: "Survived the hunt", "Caught at 12:30 by hal · 1 catch", "Left the match"… */
function story(
  match: MatchDto,
  player: PlayerDto,
): { text: string; tone: TextTone } {
  if (player.eliminatedReason) {
    // The "Out" badge is already next to the name.
    const reason = ELIMINATED_FOR[player.eliminatedReason];
    return {
      text: reason.charAt(0).toUpperCase() + reason.slice(1),
      tone: 'muted',
    };
  }
  const catches = catchesBy(match, player.userId);
  if (player.caughtBy) {
    const seconds = huntSeconds(match, player.caughtAt);
    const caught = `Caught${seconds === null ? '' : ` at ${clock(seconds)}`} by ${playerName(match, player.caughtBy)}`;
    return {
      text: catches > 0 ? `${caught} · ${catchesText(catches)}` : caught,
      tone: 'muted',
    };
  }
  if (player.team === Team.RUNNER) {
    return match.winnerTeam
      ? { text: 'Survived the hunt', tone: 'runner' }
      : { text: 'Still free', tone: 'muted' };
  }
  return {
    text: catches > 0 ? catchesText(catches) : 'No catches',
    tone: 'muted',
  };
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

/** Seconds of hunt at `at`, or null before it began. */
function huntSeconds(match: MatchDto, at: string | null): number | null {
  if (!at || !match.hidingEndsAt) return null;
  const seconds = (Date.parse(at) - Date.parse(match.hidingEndsAt)) / 1000;
  return seconds < 0 ? null : Math.round(seconds);
}

/** How long the hunt had lasted at `at` ("23 min"), or null before it began. */
function huntTime(match: MatchDto, at: string | null): string | null {
  const seconds = huntSeconds(match, at);
  if (seconds === null) return null;
  return formatDuration(
    seconds >= 60 ? Math.round(seconds / 60) * 60 : seconds,
  );
}

/** 522 -> "8:42", 3600 -> "60:00". */
function clock(seconds: number): string {
  const s = String(seconds % 60).padStart(2, '0');
  return `${Math.floor(seconds / 60)}:${s}`;
}

/** The pings that went off: one as the hunt begins, then one every interval. */
function pingsSent(match: MatchDto): number {
  const seconds = huntSeconds(match, match.endedAt);
  if (seconds === null || !match.hidingEndsAt || !match.endsAt) return 0;
  const huntLength =
    (Date.parse(match.endsAt) - Date.parse(match.hidingEndsAt)) / 1000;
  return Math.min(
    pingsDuringHunt(huntLength, match.pingIntervalSeconds),
    Math.floor(seconds / match.pingIntervalSeconds) + 1,
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  verdict: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xl,
    borderRadius: 28,
  },
  medal: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headline: {
    fontFamily: fonts.display,
    fontSize: 56,
    lineHeight: 60,
    textTransform: 'uppercase',
  },
  why: { fontSize: 16, lineHeight: 22 },
  divider: {
    alignSelf: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  mine: { fontSize: 18, fontWeight: '700', lineHeight: 24, flexShrink: 1 },
  stats: { paddingHorizontal: 0, borderRadius: 28 },
  of: { fontSize: 36, lineHeight: 42, fontFamily: undefined, opacity: 0.7 },
  players: { gap: spacing.lg, borderRadius: 28 },
  team: { gap: spacing.md },
  eyebrow: { letterSpacing: 2, textTransform: 'uppercase' },
});
