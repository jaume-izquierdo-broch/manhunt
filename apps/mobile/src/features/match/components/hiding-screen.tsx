import { type MatchDto, Team } from '@manhunt/types';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { formatDistance } from '@/lib/format';
import type { DevicePosition } from '@/lib/location/device-location';
import { AppText, Card, fonts, spacing, useThemeColors } from '@/ui';
import { distanceMeters } from '../rules/geo';
import { aliveRunners } from '../rules/players';
import { formatCountdown, msUntil } from '../rules/time';
import { PhaseChip, RoleChip } from './match-chips';
import { ProgressRing } from './progress-ring';
import { Stat, Stats } from './stats';

const COPY = {
  [Team.HUNTER]: {
    countdown: 'Hunt starts in',
    title: ['Hold your', 'position.'],
    exact:
      "Runners get a head start. You'll see them all the moment the hunt begins.",
    zone: "Runners get a head start. You'll see where each one is the moment the hunt begins.",
  },
  [Team.RUNNER]: {
    countdown: 'Hunters released in',
    title: ['Run.', 'Put distance.'],
    exact:
      'At 0:00 the hunters see where you are. Get as far from them as you can.',
    zone: 'At 0:00 the hunters see the area you are in. Get as far from them as you can.',
  },
} as const;

export interface HidingScreenProps {
  match: MatchDto;
  myTeam: Team;
  /** "Now" by the server's clock. */
  now: number;
  myPosition: DevicePosition | null;
  /** Top right: the match menu. */
  action?: ReactNode;
  /** Notices and warnings, under the header. */
  children?: ReactNode;
}

/**
 * The head start, for both roles: a countdown ring, what to do meanwhile and
 * a few figures. No map: the hunters mustn't peek, and the runners have no
 * time to look at one.
 */
export function HidingScreen({
  match,
  myTeam,
  now,
  myPosition,
  action,
  children,
}: HidingScreenProps) {
  const c = useThemeColors();
  const { width } = useWindowDimensions();
  const copy = COPY[myTeam];
  const roleColor = myTeam === Team.HUNTER ? c.hunter : c.runner;

  const remaining = msUntil(match.hidingEndsAt, now);
  const total =
    match.startedAt && match.hidingEndsAt
      ? Date.parse(match.hidingEndsAt) - Date.parse(match.startedAt)
      : 0;
  // The ring empties as the time runs out.
  const left = total > 0 && remaining !== null ? remaining / total : 0;
  const size = Math.min(260, Math.round(width * 0.66));

  const fromStart =
    myPosition && match.playArea
      ? formatDistance(distanceMeters(myPosition, match.playArea))
      : '—';

  return (
    <View style={styles.fill}>
      {/* A soft glow in the team's color behind the ring. */}
      <View pointerEvents="none" style={styles.glowLayer}>
        {[2.6, 2, 1.5].map((scale, i) => (
          <View
            key={scale}
            style={[
              styles.glow,
              {
                width: size * scale,
                height: size * scale,
                borderRadius: (size * scale) / 2,
                backgroundColor: `${roleColor}${['08', '0B', '0F'][i]}`,
              },
            ]}
          />
        ))}
      </View>

      <View style={styles.header}>
        <View style={styles.chips}>
          <RoleChip team={myTeam} />
          <PhaseChip phase="HIDING" />
        </View>
        {action}
      </View>
      {children ? <View style={styles.notices}>{children}</View> : null}

      <View style={styles.middle}>
        <View style={{ width: size, height: size }}>
          <ProgressRing
            size={size}
            stroke={10}
            progress={left}
            color={c.text}
            trackColor={c.surfaceAlt}
          />
          <View style={styles.ringText} pointerEvents="none">
            <AppText variant="caption" tone="muted" style={styles.ringLabel}>
              {copy.countdown}
            </AppText>
            <AppText
              accessibilityLabel="Countdown"
              style={[styles.ringTime, { color: c.text }]}
            >
              {remaining === null ? '--:--' : formatCountdown(remaining)}
            </AppText>
          </View>
        </View>

        <View style={styles.message}>
          <AppText style={[styles.title, { color: c.text }]}>
            {copy.title[0]}
          </AppText>
          <AppText style={[styles.title, { color: roleColor }]}>
            {copy.title[1]}
          </AppText>
          <AppText tone="muted" center style={styles.subtitle}>
            {match.pingRadiusMeters > 0 ? copy.zone : copy.exact}
          </AppText>
        </View>
      </View>

      <Card style={styles.stats}>
        <Stats>
          {myTeam === Team.HUNTER ? (
            <Stat
              label="Runners hiding"
              value={String(aliveRunners(match).length)}
            />
          ) : (
            <Stat label="From start" value={fromStart} />
          )}
          <Stat label="Play area" value={formatDistance(match.radiusMeters)} />
          <Stat label="First ping" value="At start" valueColor={c.ping} />
        </Stats>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, padding: spacing.lg, gap: spacing.md },
  glowLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: { position: 'absolute' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  chips: { flexDirection: 'row', gap: spacing.sm, flexShrink: 1 },
  notices: { gap: spacing.sm },
  middle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxl,
  },
  ringText: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLabel: {
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  ringTime: {
    fontFamily: fonts.display,
    fontSize: 76,
    lineHeight: 84,
    fontVariant: ['tabular-nums'],
  },
  message: { alignItems: 'center', gap: spacing.xs },
  title: {
    fontFamily: fonts.display,
    fontSize: 44,
    lineHeight: 46,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  subtitle: { fontSize: 16, lineHeight: 22, marginTop: spacing.sm },
  stats: { paddingHorizontal: 0, paddingVertical: spacing.md },
});
