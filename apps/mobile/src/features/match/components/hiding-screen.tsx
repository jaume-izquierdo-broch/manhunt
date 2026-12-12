import { type MatchDto, Team } from '@manhunt/types';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { AppText, fonts, spacing, useThemeColors } from '@/ui';
import { formatCountdown, msUntil } from '../rules/time';
import { MatchHud } from './match-hud';
import { ProgressRing } from './progress-ring';

const COPY = {
  countdown: 'Hunt starts in',
  title: ['Hold your', 'position.'],
  exact:
    "Runners get a head start. You'll see them all the moment the hunt begins.",
  zone: "Runners get a head start. You'll see where each one is the moment the hunt begins.",
};

export interface HidingScreenProps {
  match: MatchDto;
  /** "Now" by the server's clock. */
  now: number;
  /** Top right: the match menu. */
  action?: ReactNode;
  /** Notices and warnings, under the header. */
  children?: ReactNode;
}

/**
 * The head start, for hunters: a countdown ring, what to do meanwhile and a
 * few figures. No map, so they can't peek. (Runners see the map right away:
 * they need the limits of the area to hide.)
 */
export function HidingScreen({
  match,
  now,
  action,
  children,
}: HidingScreenProps) {
  const c = useThemeColors();
  const { width } = useWindowDimensions();

  const remaining = msUntil(match.hidingEndsAt, now);
  const total =
    match.startedAt && match.hidingEndsAt
      ? Date.parse(match.hidingEndsAt) - Date.parse(match.startedAt)
      : 0;
  // The ring empties as the time runs out.
  const left = total > 0 && remaining !== null ? remaining / total : 0;
  const size = Math.min(260, Math.round(width * 0.66));

  return (
    <View style={styles.fill}>
      <MatchHud match={match} myTeam={Team.HUNTER} now={now} action={action} />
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
              {COPY.countdown}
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
            {COPY.title[0]}
          </AppText>
          <AppText style={[styles.title, { color: c.hunter }]}>
            {COPY.title[1]}
          </AppText>
          <AppText tone="muted" center style={styles.subtitle}>
            {match.pingRadiusMeters > 0 ? COPY.zone : COPY.exact}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, padding: spacing.lg, gap: spacing.md },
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
});
