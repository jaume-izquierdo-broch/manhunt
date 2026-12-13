import { type MatchDto, MatchStatus, Team } from '@manhunt/types';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Card, radius, spacing, useThemeColors } from '@/ui';
import { aliveRunners, startedAsRunners } from '../rules/players';
import { formatCountdown, msUntil, nextPingTime } from '../rules/time';
import { PhaseChip, RoleChip } from './match-chips';
import { Stat, Stats } from './stats';
import { useTranslation } from 'react-i18next';

export interface MatchHudProps {
  match: MatchDto;
  myTeam: Team;
  /** "Now" by the server's clock. */
  now: number;
  /** Top right: the match menu. */
  action?: ReactNode;
}

/**
 * On top of the map: my role and the phase, and the figures that matter now.
 * Hiding (runners): when the hunters are released, how far I am from the
 * start and when the first ping comes. Hunting: the time left, how many
 * runners are free and when the next ping comes.
 */
export function MatchHud({ match, myTeam, now, action }: MatchHudProps) {
  const c = useThemeColors();
  const { t } = useTranslation();
  const hiding = match.status === MatchStatus.HIDING;
  const progress = phaseProgress(match, now);

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <View style={styles.chips}>
          <RoleChip team={myTeam} />
          <PhaseChip phase={hiding ? 'HIDING' : 'LIVE'} />
        </View>
        {action}
      </View>

      {hiding ? (
        <HidingStats match={match} now={now} />
      ) : (
        <HuntStats match={match} now={now} />
      )}

      {/* How far into the phase we are, in the phase's color: white while hiding, red once live. */}
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t('match.hud.progress')}
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round(progress * 100),
        }}
        style={[styles.track, { backgroundColor: c.surfaceAlt }]}
      >
        <View
          style={[
            styles.fill,
            {
              width: `${Math.round(progress * 100)}%`,
              backgroundColor: hiding ? c.text : c.primary,
            },
          ]}
        />
      </View>
    </Card>
  );
}

/** How far into the current phase we are, from 0 to 1. */
function phaseProgress(match: MatchDto, now: number): number {
  const hiding = match.status === MatchStatus.HIDING;
  const start = hiding ? match.startedAt : match.hidingEndsAt;
  const end = hiding ? match.hidingEndsAt : match.endsAt;
  if (!start || !end) return 0;
  const total = Date.parse(end) - Date.parse(start);
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, (now - Date.parse(start)) / total));
}

function HidingStats({ match, now }: { match: MatchDto; now: number }) {
  const c = useThemeColors();
  const { t } = useTranslation();
  const remaining = msUntil(match.hidingEndsAt, now);
  const countdown = remaining === null ? '--:--' : formatCountdown(remaining);
  return (
    <Stats>
      <Stat
        label={t('match.hud.huntersIn')}
        accessibilityLabel={t('match.hud.countdown')}
        value={countdown}
      />
      <FreeRunners match={match} />
      {/* The first ping comes the moment the hunt begins. */}
      <Stat
        label={t('match.hud.nextPing')}
        dotColor={c.ping}
        value={countdown}
      />
    </Stats>
  );
}

function FreeRunners({ match }: { match: MatchDto }) {
  const { t } = useTranslation();
  return (
    <Stat
      label={t('match.hud.freeRunners')}
      value={
        <>
          {aliveRunners(match).length}
          <AppText tone="muted" style={styles.of}>
            /{startedAsRunners(match).length}
          </AppText>
        </>
      }
    />
  );
}

function HuntStats({ match, now }: { match: MatchDto; now: number }) {
  const c = useThemeColors();
  const { t } = useTranslation();
  const remaining = msUntil(match.endsAt, now);
  const pingAt = nextPingTime(match, now);
  const nextPing =
    pingAt === null
      ? t('match.hud.noneLeft')
      : formatCountdown(Math.max(0, pingAt - now));
  return (
    <Stats>
      <Stat
        label={t('match.hud.timeLeft')}
        accessibilityLabel={t('match.hud.countdown')}
        value={remaining === null ? '--:--' : formatCountdown(remaining)}
      />
      <FreeRunners match={match} />
      <Stat
        label={t('match.hud.nextPing')}
        dotColor={c.ping}
        value={nextPing}
      />
    </Stats>
  );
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
  track: { height: 4 },
  fill: { height: '100%', borderRadius: radius.pill },
  of: { fontSize: 36, lineHeight: 42, fontFamily: undefined, opacity: 0.7 },
});
