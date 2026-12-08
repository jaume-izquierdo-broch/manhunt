import { type MatchDto, MatchStatus, PlayerStatus, Team } from '@manhunt/types';
import { StyleSheet, View } from 'react-native';
import { useCurrentUser } from '@/features/auth/session.store';
import {
  playersOfTeam,
  startedAsRunners,
} from '@/features/match/rules/players';
import {
  formatCountdown,
  msUntil,
  nextPingTime,
} from '@/features/match/rules/time';
import { useServerNow } from '@/features/match/use-server-clock';
import {
  AppText,
  Button,
  fonts,
  spacing,
  type ThemeColors,
  useThemeColors,
} from '@/ui';
import { Radar } from './radar';

type Color = keyof ThemeColors;

interface StatProps {
  value: string;
  label: string;
  color?: Color;
  /** Letter-spaced, for a code to read out loud. */
  spaced?: boolean;
  /** Takes the room the others leave. */
  wide?: boolean;
}

/** The top of the home screen with an open match: where it stands and the way back. */
export function CurrentMatchCard({
  match,
  onOpen,
}: {
  match: MatchDto;
  onOpen: () => void;
}) {
  const c = useThemeColors();
  const userId = useCurrentUser().user.id;
  // The phone's clock: without the match's connection there's no offset.
  const now = useServerNow(0);
  const me = match.players.find((p) => p.userId === userId);
  const inLobby = match.status === MatchStatus.LOBBY;
  const hiding = match.status === MatchStatus.HIDING;
  // Eliminated while the others still play.
  const out = !inLobby && me?.status !== PlayerStatus.ALIVE;

  const role: { label: string; color: Color } = out
    ? { label: "You're out", color: 'danger' }
    : inLobby && match.hostId === userId
      ? { label: "You're the host", color: 'hunter' }
      : me?.team === Team.RUNNER
        ? { label: "You're a runner", color: 'runner' }
        : { label: "You're a hunter", color: 'hunter' };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
    >
      <Radar style={styles.radar} />
      <View style={styles.pills}>
        {inLobby ? (
          <Pill label="IN LOBBY" color="warning" dot />
        ) : hiding ? (
          <Pill label="HIDING" color="warning" dot />
        ) : (
          <Pill label="LIVE" color="destructive" dot solid />
        )}
        <Pill label={role.label} color={role.color} />
      </View>

      <AppText variant="display" accessibilityRole="header">
        {inLobby
          ? 'YOUR MATCH\nIS WAITING'
          : hiding
            ? 'THE HUNT\nIS COMING'
            : 'MATCH IN\nPROGRESS'}
      </AppText>

      <View style={styles.stats}>
        {stats(match, now).map((stat) => (
          <Stat key={stat.label} {...stat} />
        ))}
      </View>

      <Button
        title={
          inLobby
            ? 'Back to the lobby'
            : out
              ? 'See your result'
              : 'Back to the match'
        }
        icon="arrow-forward"
        iconAfter
        large
        onPress={onOpen}
        style={styles.action}
      />
    </View>
  );
}

/** What matters in each phase: who's in, the countdown, the catches, the ping. */
function stats(match: MatchDto, now: number): StatProps[] {
  const clock = (iso: string | null) => {
    const ms = msUntil(iso, now);
    return ms === null ? '--:--' : formatCountdown(ms);
  };

  if (match.status === MatchStatus.LOBBY) {
    const players = match.players.length;
    return [
      { value: match.joinCode, label: 'Lobby code', spaced: true, wide: true },
      { value: String(players), label: players === 1 ? 'Player' : 'Players' },
    ];
  }
  if (match.status === MatchStatus.HIDING) {
    return [
      { value: clock(match.hidingEndsAt), label: 'Hunt starts' },
      {
        value: String(playersOfTeam(match, Team.HUNTER).length),
        label: 'Hunters',
      },
      {
        value: String(playersOfTeam(match, Team.RUNNER).length),
        label: 'Runners',
      },
    ];
  }

  const caught = match.players.filter((p) => p.caughtBy !== null).length;
  const pingAt = nextPingTime(match, now);
  return [
    { value: clock(match.endsAt), label: 'Time left' },
    { value: `${caught}/${startedAsRunners(match).length}`, label: 'Caught' },
    {
      value: pingAt === null ? '--' : formatCountdown(pingAt - now),
      label: 'Next ping',
      color: 'ping',
    },
  ];
}

function Pill({
  label,
  color,
  dot,
  solid,
}: {
  label: string;
  color: Color;
  dot?: boolean;
  /** Filled with the color, white text; otherwise tinted. */
  solid?: boolean;
}) {
  const c = useThemeColors();
  const fg = solid ? c.onPrimary : c[color];
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: solid ? c[color] : `${c[color]}29` },
      ]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: fg }]} /> : null}
      <AppText style={[styles.pillText, dot && styles.pillCaps, { color: fg }]}>
        {label}
      </AppText>
    </View>
  );
}

function Stat({ value, label, color, spaced, wide }: StatProps) {
  const c = useThemeColors();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[
        styles.stat,
        wide && styles.wide,
        { backgroundColor: c.surfaceAlt, borderColor: c.border },
      ]}
    >
      <AppText
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          styles.statValue,
          spaced && styles.spaced,
          { color: color ? c[color] : c.text },
        ]}
      >
        {value}
      </AppText>
      <AppText tone="muted" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.xl,
    gap: spacing.lg,
    overflow: 'hidden',
  },
  // Same place as on the card without a match.
  radar: { position: 'absolute', top: -36, right: -32 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  dot: { width: 9, height: 9, borderRadius: 5 },
  pillText: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
  pillCaps: { letterSpacing: 1.5 },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  wide: { flex: 2.4 },
  statValue: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
  },
  spaced: { letterSpacing: 5 },
  action: { marginTop: spacing.xs },
});
