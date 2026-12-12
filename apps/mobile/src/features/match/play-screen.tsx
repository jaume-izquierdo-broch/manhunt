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
import {
  Banner,
  type BannerTone,
  type IconName,
  spacing,
  type ThemeColors,
  useThemeColors,
} from '@/ui';
import { CatchCodeCard } from './components/catch-code-card';
import { CatchPanel } from './components/catch-panel';
import { MapCameraButton } from './components/map-camera-button';
import { MatchHud } from './components/match-hud';
import { MatchMap, type MapMarkerData } from './components/match-map';
import { HidingScreen } from './components/hiding-screen';
import { MatchMenu } from './components/match-menu';
import { NoticeCard } from './components/notice-card';
import { type MatchState, useMatch, useLoadedMatch } from './match.store';
import { playerName } from './rules/players';
import { formatCountdown, msUntil } from './rules/time';
import { useMapFollow } from './use-map-follow';
import { useServerNow } from './use-server-clock';

/** How long one-off notices (a ping, a catch) stay on screen. */
const NOTICE_DURATION_MS = 8_000;

const ELIMINATED_FOR: Record<EliminationReason, string> = {
  WRONG_CODES: 'too many wrong codes',
  LEFT_AREA: 'left the play area',
  LEFT_MATCH: 'left the match',
};

/** A line under the HUD: a banner, or a card for a one-off event with an icon. */
type Notice =
  | { key: string; tone: BannerTone; message: string }
  | {
      key: string;
      card: {
        icon: IconName;
        color: keyof ThemeColors;
        title: string;
        detail: string;
      };
    };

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
      {buildNotices(state, match, now, connected).map((notice) =>
        'card' in notice ? (
          <NoticeCard key={notice.key} {...notice.card} />
        ) : (
          <Banner
            key={notice.key}
            tone={notice.tone}
            message={notice.message}
          />
        ),
      )}
      <LocationAccessNotice
        tone="danger"
        askMessage="You can't play without location access."
      />
    </>
  );

  // The head start: no map for anyone, just the countdown.
  if (hiding) {
    return (
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[styles.fill, { backgroundColor: c.background }]}
      >
        <HidingScreen
          match={match}
          myTeam={me.team}
          now={now}
          myPosition={state.myPosition}
          action={menu}
        >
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
    description: 'Teammate',
    kind: 'teammate' as const,
  }));
  const pinged = (state.lastPing?.runners ?? []).map((p) => ({
    id: p.userId,
    lat: p.lat,
    lng: p.lng,
    title: playerName(match, p.userId),
    description: 'Last ping',
    kind: 'ping' as const,
    zoneRadiusMeters: state.lastPing?.zoneRadiusMeters,
  }));
  const exposed = Object.values(state.exposed).map((p) => ({
    id: p.userId,
    lat: p.lat,
    lng: p.lng,
    title: playerName(match, p.userId),
    description: 'Outside the play area',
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
  const name = (userId: string) =>
    userId === me.userId ? 'You' : playerName(match, userId);

  const notices: Notice[] = [];
  if (!connected) {
    notices.push({
      key: 'connection',
      tone: 'info',
      message: 'Connection lost. Reconnecting…',
    });
  }
  const outsideFor = msUntil(state.outsideUntil, now);
  if (outsideFor !== null) {
    notices.push({
      key: 'outside',
      tone: 'danger',
      message:
        `You're outside the play area. Come back within ${formatCountdown(outsideFor)} or you're out.` +
        (match.status === MatchStatus.ACTIVE
          ? ' Until then, the other team can see you.'
          : ''),
    });
  }
  const zone = match.pingRadiusMeters > 0;
  if (me.team === Team.HUNTER && isRecent(state.lastPing?.at)) {
    notices.push({
      key: 'ping',
      card: {
        icon: 'radio-outline',
        color: 'ping',
        title: 'New ping',
        detail: zone
          ? 'Runners’ areas were updated'
          : 'Runners’ positions were updated',
      },
    });
  }
  if (me.team === Team.RUNNER && isRecent(state.lastSpottedAt)) {
    notices.push({
      key: 'ping',
      card: {
        icon: 'radio-outline',
        color: 'ping',
        title: 'Ping sent',
        detail: zone
          ? 'Hunters can see your area now'
          : 'Hunters can see your position now',
      },
    });
  }
  const elimination = state.lastElimination;
  if (elimination && isRecent(elimination.at)) {
    notices.push({
      key: `eliminated-${elimination.userId}`,
      tone: 'info',
      message: `${name(elimination.userId)} is out: ${ELIMINATED_FOR[elimination.reason]}`,
    });
  }
  if (state.lastCatch && isRecent(state.lastCatch.at)) {
    const { hunterId, runnerId } = state.lastCatch;
    notices.push(
      runnerId === me.userId
        ? {
            key: `catch-${runnerId}`,
            tone: 'hunter',
            message: `${name(hunterId)} caught you: you're a hunter now!`,
          }
        : {
            key: `catch-${runnerId}`,
            tone: 'info',
            message: `${name(hunterId)} caught ${playerName(match, runnerId)}, who joins the hunters`,
          },
    );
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
