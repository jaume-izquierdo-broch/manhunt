import {
  type AreaWarningPayload,
  type CatchCodePayload,
  type CatchResult,
  type MatchDto,
  type MatchFinishedPayload,
  type MatchSnapshot,
  MatchStatus,
  type PingNoticePayload,
  type PingRevealPayload,
  type PlayerCaughtPayload,
  type PlayerEliminatedPayload,
  type PlayerExposedPayload,
  PlayerStatus,
  type PositionDto,
  Team,
} from '@manhunt/types';
import { create } from 'zustand';
import { haptics } from '@/lib/haptics';
import { ClientErrorCode } from '@/lib/http/api-error';
import type { DevicePosition } from '@/lib/location/device-location';
import { useRealtime } from '@/features/realtime/realtime.store';
import { emitWithAck, GameActionError } from '@/features/realtime/socket';
import { clockOffsetMs } from './rules/time';

/**
 * Everything about the match on screen, from the lobby to the results.
 *
 * - `useMatchConnection` fills it: every server event calls one action below.
 * - `useLocationTracking` adds the phone's position.
 * - The screens (lobby, play, results) read it with selectors:
 *     const match = useMatch((s) => s.match);
 */
export interface MatchState {
  /** Latest subscription error, to display. */
  error: string | null;
  match: MatchDto | null;
  /** My team and status. */
  me: MatchSnapshot['me'] | null;
  /** Latest position of each other hunter, by userId (runners play alone). */
  teammates: Record<string, PositionDto>;
  /** Players of the other team outside the area, where they are, by userId. */
  exposed: Record<string, PositionDto>;
  /** Latest ping (hunters only). */
  lastPing: PingRevealPayload | null;
  /** When the hunters last saw me (runners only). */
  lastSpottedAt: string | null;
  lastCatch: PlayerCaughtPayload | null;
  /** The latest player put out for breaking a rule. */
  lastElimination: PlayerEliminatedPayload | null;
  /** The code I show when a hunter tags me (runners only). */
  myCatchCode: string | null;
  /** I'm outside the play area: come back before this, or I'm out. */
  outsideUntil: string | null;
  /** The host closed the lobby, or kicked me. */
  closed: boolean;
  /** Server clock minus local clock (ms), for countdowns. */
  clockOffsetMs: number;

  /** My position, while GPS tracking is on. */
  myPosition: DevicePosition | null;
}

export interface MatchActions {
  // --- Subscription (useMatchConnection) ---
  reset: () => void;
  failed: (message: string) => void;

  // --- Server events ---
  loadSnapshot: (snapshot: MatchSnapshot, receivedAt: number) => void;
  /** A new version of the match (from the socket or a REST response). */
  updateMatch: (match: MatchDto) => void;
  teammateMoved: (position: PositionDto) => void;
  pingRevealed: (ping: PingRevealPayload) => void;
  spottedByHunters: (notice: PingNoticePayload) => void;
  catchCodeReceived: (payload: CatchCodePayload) => void;
  areaWarned: (warning: AreaWarningPayload) => void;
  playerExposed: (exposed: PlayerExposedPayload) => void;
  playerCaught: (caught: PlayerCaughtPayload) => void;
  playerEliminated: (eliminated: PlayerEliminatedPayload) => void;
  matchFinished: (finished: MatchFinishedPayload) => void;
  matchClosed: () => void;

  // --- Device (useLocationTracking) ---
  setMyPosition: (position: DevicePosition | null) => void;

  // --- What the player can do ---
  /** Catches the runner whose code this is (the one they showed me). */
  catchRunner: (code: string) => Promise<CatchResult>;
}

const initialState: MatchState = {
  error: null,
  match: null,
  me: null,
  teammates: {},
  exposed: {},
  lastPing: null,
  lastSpottedAt: null,
  lastCatch: null,
  lastElimination: null,
  myCatchCode: null,
  outsideUntil: null,
  closed: false,
  clockOffsetMs: 0,
  myPosition: null,
};

export const useMatch = create<MatchState & MatchActions>()((set, get) => ({
  ...initialState,

  // --- Subscription -------------------------------------------------------
  reset: () => set(initialState),
  failed: (message) => set({ error: message }),

  // --- Server events ------------------------------------------------------
  loadSnapshot: (snapshot, receivedAt) =>
    set({
      error: null,
      match: snapshot.match,
      me: snapshot.me,
      teammates: Object.fromEntries(
        snapshot.teammates.map((p) => [p.userId, p]),
      ),
      exposed: Object.fromEntries(snapshot.exposed.map((p) => [p.userId, p])),
      lastPing: snapshot.lastPing,
      myCatchCode: snapshot.myCatchCode,
      outsideUntil: snapshot.outsideUntil,
      clockOffsetMs: clockOffsetMs(snapshot.serverTime, receivedAt),
    }),

  updateMatch: (match) => {
    const current = get().match;
    if (current && current.id !== match.id) return; // a late event from another match
    set(withMatch(get(), match));
  },

  teammateMoved: (position) => {
    if (position.userId === get().me?.userId) return;
    set((s) => ({
      teammates: { ...s.teammates, [position.userId]: position },
    }));
  },

  pingRevealed: (ping) => set({ lastPing: ping }),

  spottedByHunters: (notice) => {
    haptics.warning();
    set({ lastSpottedAt: notice.at });
  },

  catchCodeReceived: ({ matchId, code }) => {
    if (get().match?.id === matchId) set({ myCatchCode: code });
  },

  areaWarned: ({ matchId, eliminatesAt }) => {
    if (get().match?.id !== matchId) return;
    if (eliminatesAt) haptics.warning();
    set({ outsideUntil: eliminatesAt });
  },

  playerExposed: ({ matchId, userId, position }) => {
    if (get().match?.id !== matchId) return;
    const { [userId]: _previous, ...others } = get().exposed;
    set({ exposed: position ? { ...others, [userId]: position } : others });
  },

  playerCaught: (caught) => {
    const state = get();
    if (caught.runnerId === state.me?.userId) haptics.error();
    if (caught.hunterId === state.me?.userId) haptics.success();

    // The caught runner joins the hunters (and if they were outside the area,
    // they're no longer shown as a runner there).
    const { [caught.runnerId]: _exposed, ...exposed } = state.exposed;
    const match = state.match && {
      ...state.match,
      players: state.match.players.map((p) =>
        p.userId === caught.runnerId
          ? {
              ...p,
              team: Team.HUNTER,
              caughtBy: caught.hunterId,
              caughtAt: caught.at,
            }
          : p,
      ),
    };
    set({
      exposed,
      ...(match ? withMatch({ ...state, exposed }, match) : {}),
      lastCatch: caught,
    });
  },

  playerEliminated: (eliminated) => {
    const state = get();
    if (state.match?.id !== eliminated.matchId) return;
    if (eliminated.userId === state.me?.userId) haptics.error();
    const match = {
      ...state.match,
      players: state.match.players.map((p) =>
        p.userId === eliminated.userId
          ? {
              ...p,
              status: PlayerStatus.ELIMINATED,
              eliminatedReason: eliminated.reason,
              eliminatedAt: eliminated.at,
            }
          : p,
      ),
    };
    const { [eliminated.userId]: _gone, ...teammates } = state.teammates;
    const { [eliminated.userId]: _exposed, ...exposed } = state.exposed;
    set({
      ...withMatch(state, match),
      teammates,
      exposed,
      lastElimination: eliminated,
    });
  },

  matchFinished: (finished) => {
    const { match } = get();
    if (!match) return;
    set({
      ...withMatch(get(), {
        ...match,
        status: MatchStatus.FINISHED,
        winnerTeam: finished.winnerTeam,
        endedAt: finished.endedAt,
      }),
      exposed: {},
      myCatchCode: null,
      outsideUntil: null,
    });
  },

  matchClosed: () => set({ closed: true }),

  // --- Device -------------------------------------------------------------
  setMyPosition: (position) => set({ myPosition: position }),

  // --- What the player can do ---------------------------------------------
  catchRunner: async (code) =>
    emitWithAck(connectedSocket(), 'catch:attempt', { code }),
}));

function connectedSocket() {
  const { socket } = useRealtime.getState();
  if (!socket?.connected) {
    throw new GameActionError(
      ClientErrorCode.NETWORK_ERROR,
      'Not connected to the server',
    );
  }
  return socket;
}

/** The loaded match. Only for the screens MatchScreen shows once it exists. */
export function useLoadedMatch(): MatchDto {
  const match = useMatch((s) => s.match);
  if (!match) throw new Error('The match has not loaded yet');
  return match;
}

/**
 * Applies a new version of the match and recomputes my team and status from it.
 * If I'm no longer among the players, I was kicked: the match counts as closed.
 */
function withMatch(state: MatchState, match: MatchDto): Partial<MatchState> {
  if (!state.me) return { match };
  const mine = match.players.find((p) => p.userId === state.me?.userId);
  if (!mine) return { match, closed: true };
  const teamChanged = mine.team !== state.me.team;
  const out = mine.status !== PlayerStatus.ALIVE;
  return {
    match,
    me: { userId: mine.userId, team: mine.team, status: mine.status },
    // Caught: what I knew as a runner no longer applies.
    ...(teamChanged && {
      teammates: {},
      exposed: {},
      myCatchCode: null,
      outsideUntil: null,
      lastSpottedAt: null,
    }),
    // Once out, I see nothing of what happens in the match any more.
    ...(out && {
      teammates: {},
      exposed: {},
      lastPing: null,
      myCatchCode: null,
      outsideUntil: null,
    }),
  };
}
