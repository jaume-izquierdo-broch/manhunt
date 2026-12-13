import {
  canCatchFrom,
  EliminationReason,
  type MatchDto,
  MatchStatus,
  Team,
} from '@manhunt/types';
import { useEffect } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LocationAccessNotice } from '@/features/location/location-access-notice';
import { useRealtime } from '@/features/realtime/realtime.store';
import { type IconName, spacing, type ThemeColors, useThemeColors } from '@/ui';
import { CatchCodeCard } from './components/catch-code-card';
import { CatchPanel } from './components/catch-panel';
import { MapCameraButton } from './components/map-camera-button';
import { MatchHud } from './components/match-hud';
import { MatchMap, type MapMarkerData } from './components/match-map';
import { HidingScreen } from './components/hiding-screen';
import { MatchMenu } from './components/match-menu';
import { NoticeCard, type NoticeCardProps } from './components/notice-card';
import { type MatchState, useMatch, useLoadedMatch } from './match.store';
import { playerName } from './rules/players';
import { formatCountdown, msUntil } from './rules/time';
import { useMapFollow } from './use-map-follow';
import { useServerNow } from './use-server-clock';
import { i18n } from '@/i18n';
import { useTranslation } from 'react-i18next';

/** How long one-off notices (a ping, a catch) stay on screen. */
const NOTICE_DURATION_MS = 8_000;

const ELIMINATED_FOR: Record<
  EliminationReason,
  { icon: IconName; color: keyof ThemeColors }
> = {
  WRONG_CODES: { icon: 'lock-closed-outline', color: 'primary' },
  LEFT_AREA: { icon: 'walk-outline', color: 'primary' },
  LEFT_MATCH: { icon: 'exit-outline', color: 'surfaceAlt' },
};

/** A line under the HUD. */
type Notice = { key: string } & NoticeCardProps;

/**
 * The match being played (HIDING / ACTIVE), for players still in it: map,
 * countdown, notices, and catching or being caught. Players who are out see
 * their result instead (MatchScreen decides).
 */
export function PlayScreen() {
  // The whole state: this screen shows most of it, and redraws every second anyway.
  const state = useMatch();
  const match = useLoadedMatch();
  const connected = useRealtime((s) => s.status === 'connected');
  const now = useServerNow(state.clockOffsetMs);
  const c = useThemeColors();
  // Redraws in a new language: the notices and markers are worded below.
  useTranslation();
  const camera = useMapFollow(match.playArea ?? null, state.myPosition);

  // Leaving this screen would stop sharing my position: Android's back does nothing here.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  const me = state.me;
  const area = match.playArea; // set when the match starts
  if (!me || !area) return null;

  const isHunter = me.team === Team.HUNTER;
  const hiding = match.status === MatchStatus.HIDING;
  const mine = match.players.find((p) => p.userId === me.userId);
  // A runner just caught joins the hunters, but has to wait to catch.
  const catchWaitMs = mine ? Math.max(0, canCatchFrom(mine) - now) : 0;

  const menu = <MatchMenu match={match} isHost={match.hostId === me.userId} />;
  const notices = (
    <>
      {buildNotices(state, match, now, connected).map(({ key, ...card }) => (
        <NoticeCard key={key} {...card} />
      ))}
      <LocationAccessNotice card askMessage={i18n.t('location.matchAsk')} />
    </>
  );

  // The head start of the hunters: no map, just the countdown. The runners
  // see the map right away, to know the limits of the area.
  if (hiding && isHunter) {
    return (
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[styles.fill, { backgroundColor: c.background }]}
      >
        <HidingScreen match={match} now={now} action={menu}>
          {notices}
        </HidingScreen>
      </SafeAreaView>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: c.background }]}>
      <MatchMap
        area={area}
        markers={buildMarkers(state, match)}
        accentColor={isHunter ? c.hunter : c.runner}
        rivalColor={isHunter ? c.runner : c.hunter}
        mapRef={camera.mapRef}
        onPanDrag={camera.stopFollowing}
      />

      <SafeAreaView
        edges={['top', 'bottom']}
        style={[StyleSheet.absoluteFill, styles.layer]}
        pointerEvents="box-none"
      >
        <View style={styles.top} pointerEvents="box-none">
          <MatchHud match={match} myTeam={me.team} now={now} action={menu} />
          {notices}
        </View>

        <View style={styles.bottom} pointerEvents="box-none">
          <View style={styles.cameraButton}>
            <MapCameraButton
              following={camera.following}
              onPress={camera.toggle}
            />
          </View>
          {isHunter ? (
            <CatchPanel onCatch={state.catchRunner} waitMs={catchWaitMs} />
          ) : null}
          {!isHunter && state.myCatchCode ? (
            <CatchCodeCard code={state.myCatchCode} />
          ) : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

/** Other hunters and the latest ping (hunters), and anyone of the other team outside the area. */
function buildMarkers(state: MatchState, match: MatchDto): MapMarkerData[] {
  const teammates = Object.values(state.teammates).map((p) => ({
    id: p.userId,
    lat: p.lat,
    lng: p.lng,
    title: playerName(match, p.userId),
    description: i18n.t('match.marker.teammate'),
    kind: 'teammate' as const,
  }));
  const pinged = (state.lastPing?.runners ?? []).map((p) => ({
    id: p.userId,
    lat: p.lat,
    lng: p.lng,
    title: playerName(match, p.userId),
    description: i18n.t('match.marker.lastPing'),
    kind: 'ping' as const,
    zoneRadiusMeters: state.lastPing?.zoneRadiusMeters,
  }));
  const exposed = Object.values(state.exposed).map((p) => ({
    id: p.userId,
    lat: p.lat,
    lng: p.lng,
    title: playerName(match, p.userId),
    description: i18n.t('match.marker.outside'),
    kind: 'exposed' as const,
  }));
  return [...teammates, ...pinged, ...exposed];
}

/** One-off and ongoing warnings shown under the HUD. */
function buildNotices(
  state: MatchState,
  match: MatchDto,
  now: number,
  connected: boolean,
): Notice[] {
  const { me } = state;
  if (!me) return [];
  const isRecent = (iso: string | null | undefined) =>
    !!iso && now - Date.parse(iso) < NOTICE_DURATION_MS;
  const name = (userId: string) => playerName(match, userId);

  const notices: Notice[] = [];
  if (!connected) {
    notices.push({
      key: 'connection',
      icon: 'cloud-offline-outline',
      color: 'surfaceAlt',
      iconColor: 'text',
      title: i18n.t('match.notice.connection.title'),
      detail: i18n.t('match.notice.connection.detail'),
      when: null,
    });
  }
  const outsideFor = msUntil(state.outsideUntil, now);
  if (outsideFor !== null) {
    notices.push({
      key: 'outside',
      icon: 'warning-outline',
      color: 'primary',
      title: i18n.t('match.notice.outside.title'),
      detail:
        match.status === MatchStatus.ACTIVE
          ? i18n.t('match.notice.outside.detailSeen')
          : i18n.t('match.notice.outside.detail'),
      when: formatCountdown(outsideFor),
    });
  }
  const zone = match.pingRadiusMeters > 0;
  if (me.team === Team.HUNTER && isRecent(state.lastPing?.at)) {
    notices.push({
      key: 'ping',
      icon: 'radio-outline',
      color: 'ping',
      title: i18n.t('match.notice.ping.title'),
      detail: zone
        ? i18n.t('match.notice.ping.zone')
        : i18n.t('match.notice.ping.exact'),
    });
  }
  if (me.team === Team.RUNNER && isRecent(state.lastSpottedAt)) {
    notices.push({
      key: 'ping',
      icon: 'radio-outline',
      color: 'ping',
      title: i18n.t('match.notice.spotted.title'),
      detail: zone
        ? i18n.t('match.notice.spotted.zone')
        : i18n.t('match.notice.spotted.exact'),
    });
  }
  const elimination = state.lastElimination;
  if (elimination && isRecent(elimination.at)) {
    const why = ELIMINATED_FOR[elimination.reason];
    const you = elimination.userId === me.userId;
    notices.push({
      key: `eliminated-${elimination.userId}`,
      icon: why.icon,
      color: why.color,
      iconColor: why.color === 'surfaceAlt' ? 'text' : 'onPrimary',
      title: you
        ? i18n.t('match.notice.out.you')
        : i18n.t('match.notice.out.other', { name: name(elimination.userId) }),
      detail: i18n.t(`results.out.${elimination.reason}`),
    });
  }
  if (state.lastCatch && isRecent(state.lastCatch.at)) {
    const { hunterId, runnerId } = state.lastCatch;
    const caught = runnerId === me.userId;
    notices.push({
      key: `catch-${runnerId}`,
      icon: 'hand-left-outline',
      color: 'hunter',
      title: caught
        ? i18n.t('match.notice.caught.you')
        : i18n.t('match.notice.caught.other', { name: name(runnerId) }),
      detail: caught
        ? i18n.t('match.notice.caught.youDetail', { name: name(hunterId) })
        : hunterId === me.userId
          ? i18n.t('match.notice.caught.byMe', { name: name(runnerId) })
          : i18n.t('match.notice.caught.otherDetail', { name: name(hunterId) }),
    });
  }
  return notices;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  layer: { justifyContent: 'space-between' },
  top: { padding: spacing.md, gap: spacing.sm },
  bottom: { padding: spacing.md, gap: spacing.sm },
  cameraButton: { alignSelf: 'flex-end' },
});
