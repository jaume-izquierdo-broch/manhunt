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
import { Trans, useTranslation } from 'react-i18next';
import { i18n } from '@/i18n';
import { formatDuration } from '@/lib/format';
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

const TEAM = {
  [Team.HUNTER]: { title: 'team.hunters', tone: 'hunter' },
  [Team.RUNNER]: { title: 'team.runners', tone: 'runner' },
} as const satisfies Record<Team, { title: string; tone: TextTone }>;

/** Why a player is out, as a line under their name (`results.out.<reason>`). */
const outReason = (reason: EliminationReason) =>
  i18n.t(`results.out.${reason}`);

/**
 * The end of the match: who won, and what happened to each player. A player
 * who is out (eliminated) while the others still play sees only their own
 * result until the match ends; then this screen shows the whole of it.
 */
export function ResultsScreen() {
  const { t } = useTranslation();
  const userId = useCurrentUser().user.id;
  const match = useLoadedMatch();
  const router = useRouter();
  const setCurrentMatch = useSetCurrentMatch();

  const backHome = () => {
    // The match is over: no longer the one the home sends you back to.
    setCurrentMatch(null);
    goHome(router);
  };
  const footer = <Button title={t('match.backHome')} onPress={backHome} />;

  if (match.status !== MatchStatus.FINISHED) {
    const me = match.players.find((p) => p.userId === userId);
    return (
      // No way home yet: you're still in the match until it ends.
      <Screen scroll edges={['top', 'bottom']}>
        <Card>
          <AppText variant="title" tone="danger" center>
            {t('results.youreOut')}
          </AppText>
          <AppText center tone="muted">
            {me ? myOutcome(match, me) : ''}
          </AppText>
        </Card>
        <AppText center tone="muted">
          {t('results.stillGoing')}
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
            label={t('results.stats.played')}
            accessibilityLabel={t('results.stats.playedLabel')}
            value={clock(huntSeconds(match, match.endedAt) ?? 0)}
          />
          <Stat
            center
            label={t('results.stats.caught')}
            accessibilityLabel={t('results.stats.caughtLabel')}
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
            label={t('results.stats.pings')}
            accessibilityLabel={t('results.stats.pingsLabel')}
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
              {t(TEAM[team].title)}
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
  const { t } = useTranslation();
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
          <Trans
            i18nKey="results.teamWins"
            values={{ team: t(TEAM[winner].title) }}
            components={{
              team: (
                <AppText
                  style={[
                    styles.headline,
                    { color: winner === Team.HUNTER ? c.hunter : c.runner },
                  ]}
                />
              ),
            }}
          />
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
      title: i18n.t('results.ended'),
      why: i18n.t('results.why.endedEarly'),
    };
  }
  return {
    title: i18n.t('results.teamWins', { team: i18n.t(TEAM[winner].title) }),
    why: whyItEnded(match, winner),
  };
}

function whyItEnded(match: MatchDto, winner: Team): string {
  const hunt = huntTime(match, match.endedAt);
  // With "_after" when we know how long the hunt lasted.
  const after = (key: 'allCaught' | 'noRunners' | 'noHunters') =>
    hunt
      ? i18n.t(`results.why.${key}After`, { time: hunt })
      : i18n.t(`results.why.${key}`);
  if (winner === Team.HUNTER) {
    const allCaught = startedAsRunners(match).every((p) => p.caughtBy);
    return after(allCaught ? 'allCaught' : 'noRunners');
  }
  const huntersLeft = playersOfTeam(match, Team.HUNTER).some(
    (p) => p.status === PlayerStatus.ALIVE,
  );
  if (!huntersLeft) return after('noHunters');
  return i18n.t('results.why.timeRanOut', {
    count: aliveRunners(match).length,
  });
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

const catchesText = (count: number) => i18n.t('results.catches', { count });

/** Under each player: "Survived the hunt", "Caught at 12:30 by hal · 1 catch", "Left the match"… */
function story(
  match: MatchDto,
  player: PlayerDto,
): { text: string; tone: TextTone } {
  if (player.eliminatedReason) {
    // The "Out" badge is already next to the name.
    return { text: outReason(player.eliminatedReason), tone: 'muted' };
  }
  const catches = catchesBy(match, player.userId);
  if (player.caughtBy) {
    const seconds = huntSeconds(match, player.caughtAt);
    const by = playerName(match, player.caughtBy);
    const caught =
      seconds === null
        ? i18n.t('results.story.caughtBy', { name: by })
        : i18n.t('results.story.caughtAtBy', {
            time: clock(seconds),
            name: by,
          });
    return {
      text: catches > 0 ? `${caught} · ${catchesText(catches)}` : caught,
      tone: 'muted',
    };
  }
  if (player.team === Team.RUNNER) {
    return match.winnerTeam
      ? { text: i18n.t('results.story.survived'), tone: 'runner' }
      : { text: i18n.t('results.story.stillFree'), tone: 'muted' };
  }
  return {
    text:
      catches > 0 ? catchesText(catches) : i18n.t('results.story.noCatches'),
    tone: 'muted',
  };
}

/** My own match in one line, whatever the team result. */
function myStory(match: MatchDto, me: PlayerDto): string {
  if (me.eliminatedReason) {
    return i18n.t(`results.mine.out.${me.eliminatedReason}`);
  }
  const catches = catchesBy(match, me.userId);
  if (me.caughtBy) {
    const hunt = huntTime(match, me.caughtAt);
    const name = playerName(match, me.caughtBy);
    const caught = hunt
      ? i18n.t('results.mine.caughtAfter', { name, time: hunt })
      : i18n.t('results.mine.caught', { name });
    return catches > 0
      ? i18n.t('results.mine.caughtThenCaught', { caught, count: catches })
      : `${caught}.`;
  }
  if (me.team === Team.RUNNER) {
    return match.winnerTeam
      ? i18n.t('results.mine.stayedFree')
      : i18n.t('results.mine.stillFree');
  }
  return catches > 0
    ? i18n.t('results.mine.youCaught', { count: catches })
    : i18n.t('results.mine.noCatches');
}

/** Why I'm out, and how long I lasted in the hunt. */
function myOutcome(match: MatchDto, me: PlayerDto): string {
  const why = i18n.t(
    `results.outcome.${me.eliminatedReason ?? EliminationReason.LEFT_AREA}`,
  );
  const hunt = huntTime(match, me.eliminatedAt);
  return hunt
    ? i18n.t('results.outcome.after', { why, time: hunt })
    : `${why}.`;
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
