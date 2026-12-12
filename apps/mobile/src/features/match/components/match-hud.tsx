import { type MatchDto, MatchStatus, Team } from '@manhunt/types';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Card,
  Icon,
  IconBadge,
  type IconName,
  radius,
  spacing,
  type ThemeColors,
  useThemeColors,
} from '@/ui';
import { aliveRunners, startedAsRunners } from '../rules/players';
import { formatCountdown, msUntil, nextPingTime } from '../rules/time';

type Color = keyof ThemeColors;

/**
 * The phase looks the same for both roles: neutral while hiding, red (like
 * "live") during the hunt. Team colors are only for the role.
 */
const PHASES = {
  HIDING: {
    label: 'Hiding',
    color: 'textMuted',
    dot: 'text',
    countdown: 'The hunt starts in',
  },
  ACTIVE: {
    label: 'Hunting',
    color: 'primary',
    dot: 'primary',
    countdown: 'Time left',
  },
} satisfies Record<
  string,
  { label: string; color: Color; dot: Color; countdown: string }
>;

const ROLES = {
  [Team.HUNTER]: { label: 'Hunter', icon: 'eye-outline', color: 'hunter' },
  [Team.RUNNER]: {
    label: 'Runner',
    icon: 'footsteps-outline',
    color: 'runner',
  },
} satisfies Record<Team, { label: string; icon: IconName; color: Color }>;

export interface MatchHudProps {
  match: MatchDto;
  myTeam: Team;
  /** "Now" by the server's clock. */
  now: number;
  /** Top right, such as the host's "End match". */
  action?: ReactNode;
}

/**
 * On top of the map: the phase and my role, the countdown with how far into
 * the phase we are, how many runners are free and when the next ping comes.
 */
export function MatchHud({ match, myTeam, now, action }: MatchHudProps) {
  const c = useThemeColors();
  const hiding = match.status === MatchStatus.HIDING;
  const phase = hiding ? PHASES.HIDING : PHASES.ACTIVE;
  const role = ROLES[myTeam];

  const phaseStart = hiding ? match.startedAt : match.hidingEndsAt;
  const phaseEnd = hiding ? match.hidingEndsAt : match.endsAt;
  const remaining = msUntil(phaseEnd, now);
  const progress = phaseProgress(phaseStart, phaseEnd, now);

  const pingAt = nextPingTime(match, now);
  const nextPing = hiding
    ? 'At the start'
    : pingAt === null
      ? 'None left'
      : formatCountdown(Math.max(0, pingAt - now));

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <View style={styles.chips}>
          <PhaseChip phase={phase} />
          <Chip label={role.label} icon={role.icon} color={role.color} />
        </View>
        {action}
      </View>

      <View>
        <AppText variant="caption" tone="muted">
          {phase.countdown}
        </AppText>
        <AppText
          accessibilityLabel="Countdown"
          style={[styles.countdown, { color: c.text }]}
        >
          {remaining === null ? '--:--' : formatCountdown(remaining)}
        </AppText>
        <View style={[styles.track, { backgroundColor: c.surfaceAlt }]}>
          <View
            style={[
              styles.fill,
              {
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: c.text,
              },
            ]}
          />
        </View>
      </View>

      <View style={styles.stats}>
        <Stat
          icon="footsteps-outline"
          color="runner"
          label="Free runners"
          value={`${aliveRunners(match).length} / ${startedAsRunners(match).length}`}
        />
        <Stat
          icon="radio-outline"
          color="ping"
          label="Next ping"
          value={nextPing}
        />
      </View>
    </Card>
  );
}

/** How far into the phase we are, from 0 to 1. */
function phaseProgress(
  start: string | null,
  end: string | null,
  now: number,
): number {
  if (!start || !end) return 0;
  const total = Date.parse(end) - Date.parse(start);
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, (now - Date.parse(start)) / total));
}

/** The phase: a dot and a label, neutral or red. */
function PhaseChip({ phase }: { phase: (typeof PHASES)[keyof typeof PHASES] }) {
  const c = useThemeColors();
  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor:
            phase.color === 'primary' ? `${c.primary}26` : c.surfaceAlt,
        },
      ]}
    >
      <View style={[styles.phaseDot, { backgroundColor: c[phase.dot] }]} />
      <AppText
        variant="caption"
        style={[styles.chipText, { color: c[phase.color] }]}
      >
        {phase.label}
      </AppText>
    </View>
  );
}

function Chip({
  label,
  icon,
  color,
}: {
  label: string;
  icon: IconName;
  color: Color;
}) {
  const c = useThemeColors();
  return (
    <View style={[styles.chip, { backgroundColor: `${c[color]}26` }]}>
      <Icon name={icon} size={14} color={color} />
      <AppText variant="caption" style={[styles.chipText, { color: c[color] }]}>
        {label}
      </AppText>
    </View>
  );
}

function Stat({
  icon,
  color,
  label,
  value,
}: {
  icon: IconName;
  color: Color;
  label: string;
  value: string;
}) {
  const c = useThemeColors();
  return (
    <View style={[styles.stat, { backgroundColor: c.surfaceAlt }]}>
      <IconBadge name={icon} color={color} size={32} />
      <View style={styles.statText}>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {label}
        </AppText>
        <AppText variant="label" style={styles.tabular} numberOfLines={1}>
          {value}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  chips: { flexDirection: 'row', gap: spacing.xs, flexShrink: 1 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  chipText: { fontWeight: '700' },
  phaseDot: { width: 7, height: 7, borderRadius: 4 },
  countdown: {
    fontSize: 40,
    lineHeight: 46,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 4,
    borderRadius: radius.pill,
    overflow: 'hidden',
    marginTop: spacing.xs,
  },
  fill: { height: '100%', borderRadius: radius.pill },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  statText: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
});
