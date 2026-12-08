import { LOBBY_LOCATION, MatchStatus, PlayerStatus } from '@manhunt/types';
import { useEffect, useRef } from 'react';
import {
  canLocate,
  useLocationAccess,
  useLocationAccessStore,
} from '@/features/location/location-access.store';
import { useRealtime } from '@/features/realtime/realtime.store';
import { emitWithAck } from '@/features/realtime/socket';
import {
  getRecentPosition,
  watchPosition,
} from '@/lib/location/device-location';
import {
  startBackgroundLocation,
  stopBackgroundLocation,
} from './background-location';
import { useMatch } from './match.store';
import { isLive } from './rules/players';
import {
  DEFAULT_REPORT_POLICY,
  type ReportedPosition,
  type ReportPolicy,
  shouldReport,
} from './rules/location-reporting';

const CHECK_EVERY_MS = 1_000;

/** In the lobby only the distance to the host matters: a few meters decide who is ready. */
const LOBBY_REPORT_POLICY: ReportPolicy = {
  minIntervalMs: 5_000,
  heartbeatMs: LOBBY_LOCATION.reportEveryMs,
  minMoveMeters: 5,
};

/**
 * The phone's GPS in the lobby (so everyone sees who is ready to start) and
 * during the match while I'm still free. Off otherwise, to save battery:
 *
 * 1. Watches the position and keeps it in the store (`myPosition`).
 * 2. Sends it to the server when `shouldReport` says so: when I move, and every
 *    few seconds even if I stand still, so catches can be validated.
 * 3. During the match, keeps sending it with the phone locked or the app in
 *    the background (`background-location.ts`), so the pings stay true.
 */
export function useLocationTracking() {
  const inLobby = useMatch((s) => s.match?.status === MatchStatus.LOBBY);
  const playing = useMatch(
    (s) => isLive(s.match?.status) && s.me?.status === PlayerStatus.ALIVE,
  );
  const tracking = inLobby || playing;
  const matchId = useMatch((s) => s.match?.id ?? null);
  const access = useLocationAccess();
  const located = canLocate(access);
  const connected = useRealtime((s) => s.status === 'connected');

  // Show the system dialog once, as soon as it's needed. If it's refused, the
  // lobby and the play screen show how to allow it.
  const asked = useRef(false);
  useEffect(() => {
    if (!tracking || access !== 'askable' || asked.current) return;
    asked.current = true;
    void useLocationAccessStore.getState().fix();
  }, [tracking, access]);

  // 1. Watch the GPS.
  useEffect(() => {
    if (!tracking || !located) return;
    const { setMyPosition } = useMatch.getState();
    let stop: (() => void) | null = null;
    let cancelled = false;
    // The watch's first fix can take a while. In the lobby a recent reading is
    // enough to show I'm here right away (during the match, only fresh ones).
    if (useMatch.getState().match?.status === MatchStatus.LOBBY) {
      getRecentPosition()
        .then((recent) => {
          if (recent && !cancelled && !useMatch.getState().myPosition) {
            setMyPosition(recent);
          }
        })
        .catch(() => undefined);
    }
    watchPosition(setMyPosition)
      .then((unsubscribe) => (cancelled ? unsubscribe() : (stop = unsubscribe)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
      stop?.();
      setMyPosition(null); // don't keep reporting a position that's no longer watched
    };
  }, [tracking, located]);

  // 2. Report the position to the server.
  useEffect(() => {
    if (!tracking || !connected) return;
    const policy = inLobby ? LOBBY_REPORT_POLICY : DEFAULT_REPORT_POLICY;
    let lastReported: ReportedPosition | null = null;

    const tick = () => {
      const position = useMatch.getState().myPosition;
      const { socket } = useRealtime.getState();
      const now = Date.now();
      if (
        !position ||
        !socket ||
        !shouldReport(now, position, lastReported, policy)
      ) {
        return;
      }
      lastReported = { lat: position.lat, lng: position.lng, at: now };
      emitWithAck(socket, 'location:update', {
        lat: position.lat,
        lng: position.lng,
        ...(position.accuracy !== null && { accuracy: position.accuracy }),
      }).catch(() => {
        lastReported = null; // retry on the next tick
      });
    };

    tick();
    const id = setInterval(tick, CHECK_EVERY_MS);
    return () => clearInterval(id);
  }, [tracking, connected, inLobby]);

  // 3. In the background. If it can't start (Expo Go, or the app was already
  // in the background), the match still works while the app is open.
  useEffect(() => {
    if (!playing || !located || !matchId) return;
    startBackgroundLocation(matchId).catch(() => undefined);
    return () => {
      stopBackgroundLocation().catch(() => undefined);
    };
  }, [playing, located, matchId]);
}
