import { type MatchDto, Team } from '@manhunt/types';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Card, radius, spacing, useThemeColors } from '@/ui';
import { aliveRunners, startedAsRunners } from '../rules/players';
import { formatCountdown, msUntil, nextPingTime } from '../rules/time';
import { PhaseChip, RoleChip } from './match-chips';
import { Stat, Stats } from './stats';

export interface MatchHudProps {
  match: MatchDto;
  myTeam: Team;
  /** "Now" by the server's clock. */
  now: number;
  /** Top right: the match menu. */
  action?: ReactNode;
}

/**
 * On top of the map during the hunt: my role and the phase, the time left
 * with how far into the hunt we are, how many runners are free and when the
 * next ping comes. (While hiding, the hiding screen shows the equivalent.)
 */
export function MatchHud({ match, myTeam, now, action }: MatchHudProps) {
  const c = useThemeColors();
  const remaining = msUntil(match.endsAt, now);
  const progress = huntProgress(match, now);

  const pingAt = nextPingTime(match, now);
  const nextPing =
    pingAt === null ? 'None left' : formatCountdown(Math.max(0, pingAt - now));

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <View style={styles.chips}>
          <RoleChip team={myTeam} />
          <PhaseChip phase="LIVE" />
        </View>
        {action}
      </View>

      <Stats>
        <Stat
          label="Time left"
          accessibilityLabel="Countdown"
          value={remaining === null ? '--:--' : formatCountdown(remaining)}
        />
        <Stat
          label="Free runners"
          value={
            <>
              {aliveRunners(match).length}
              <AppText tone="muted" style={styles.of}>
                /{startedAsRunners(match).length}
              </AppText>
            </>
          }
        />
        <Stat label="Next ping" dotColor={c.ping} value={nextPing} />
      </Stats>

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
    </Card>
  );
}

/** How far into the hunt we are, from 0 to 1. */
function huntProgress(match: MatchDto, now: number): number {
  if (!match.hidingEndsAt || !match.endsAt) return 0;
  const start = Date.parse(match.hidingEndsAt);
  const total = Date.parse(match.endsAt) - start;
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, (now - start) / total));
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingHorizontal: 0,
    paddingBottom: 0,
    overflow: 'hidden',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  chips: { flexDirection: 'row', gap: spacing.sm, flexShrink: 1 },
  of: { fontSize: 36, lineHeight: 42, fontFamily: undefined, opacity: 0.7 },
  track: { height: 4 },
  fill: { height: '100%', borderRadius: radius.pill },
});
