import { z } from 'zod';
import type { PlayerStatus, Team } from './enums.js';
import type { ErrorCode } from './errors.js';
import { latSchema, lngSchema, type MatchDto } from './match.js';

/** Socket.IO namespace of the app's single realtime connection. */
export const REALTIME_NAMESPACE = '/realtime';

// ---------------------------------------------------------------------------
// Client -> server payloads (validated by the server with these schemas)
// ---------------------------------------------------------------------------

export const matchSubscribeSchema = z.object({
  matchId: z.uuid(),
});
export type MatchSubscribePayload = z.infer<typeof matchSubscribeSchema>;

/** Stop receiving a match's events (leaving its screen) without closing the socket. */
export const matchUnsubscribeSchema = matchSubscribeSchema;
export type MatchUnsubscribePayload = MatchSubscribePayload;

export const locationUpdateSchema = z.object({
  lat: latSchema,
  lng: lngSchema,
  /** GPS accuracy in meters, as reported by the device. */
  accuracy: z.number().min(0).max(10_000).optional(),
});
export type LocationUpdatePayload = z.infer<typeof locationUpdateSchema>;

/**
 * Every runner gets a code when the match starts. A hunter who tags one taps
 * "Catch": the runner's phone shows the code for a while, and the hunter types
 * it in. Without the code there's no catch, so "Catch" works from anywhere and
 * never tells the hunter where a runner is.
 */
export const CATCH_CODE_LENGTH = 4;
/** Wrong codes a hunter can type in a whole match. The last one eliminates them. */
export const MAX_WRONG_CODES = 5;
/**
 * How long the runner's phone shows the code after a hunter taps "Catch". In
 * that time, tapping it again doesn't alert the runner again.
 */
export const CATCH_REQUEST_MS = 60_000;

export const catchStartSchema = z.object({
  runnerId: z.uuid(),
});
export type CatchStartPayload = z.infer<typeof catchStartSchema>;

/** The hunter closed the code screen without catching: hide the runner's code. */
export const catchCancelSchema = catchStartSchema;
export type CatchCancelPayload = CatchStartPayload;

export const catchAttemptSchema = z.object({
  runnerId: z.uuid(),
  code: z
    .string()
    .length(CATCH_CODE_LENGTH, `The code has ${CATCH_CODE_LENGTH} digits`)
    .regex(/^\d+$/, 'The code only has digits'),
});
export type CatchAttemptPayload = z.infer<typeof catchAttemptSchema>;

// ---------------------------------------------------------------------------
// Server -> client payloads
// ---------------------------------------------------------------------------

export interface PositionDto {
  userId: string;
  lat: number;
  lng: number;
  accuracy: number | null;
  /** When the server received the position. */
  at: string;
}

/** Sent to hunters on every ping: where the free runners are. */
export interface PingRevealPayload {
  matchId: string;
  at: string;
  runners: PositionDto[];
  nextPingAt: string | null;
}

/** Sent to runners on every ping: "the hunters just saw you". */
export interface PingNoticePayload {
  matchId: string;
  at: string;
  nextPingAt: string | null;
}

export interface PlayerCaughtPayload {
  matchId: string;
  runnerId: string;
  hunterId: string;
  at: string;
  runnersRemaining: number;
}

/** A hunter typed too many wrong codes and is out of the match. */
export interface PlayerEliminatedPayload {
  matchId: string;
  hunterId: string;
  at: string;
  /** Hunters still playing. */
  huntersRemaining: number;
}

export interface MatchFinishedPayload {
  matchId: string;
  /** Null when the host ended the match early. */
  winnerTeam: Team | null;
  endedAt: string;
}

export interface MatchClosedPayload {
  matchId: string;
}

/** To a runner: a hunter tapped "Catch". Show them your code if they tagged you. */
export interface CatchCancelledPayload {
  matchId: string;
  hunterId: string;
}

export interface CatchRequestPayload {
  matchId: string;
  hunterId: string;
  /** Stop showing the code after this. */
  expiresAt: string;
}

/** A runner's own catch code, sent to them alone when the match starts. */
export interface CatchCodePayload {
  matchId: string;
  code: string;
}

/**
 * Reply to `match:subscribe`: everything a client needs to render the match.
 * Clients subscribe again after every reconnection to resynchronize.
 */
export interface MatchSnapshot {
  match: MatchDto;
  me: { userId: string; team: Team; status: PlayerStatus };
  /** Latest known positions of your own team. */
  teammates: PositionDto[];
  /** Latest ping (hunters only). */
  lastPing: PingRevealPayload | null;
  /** My code to show when I'm tagged (runners still free). */
  myCatchCode: string | null;
  nextPingAt: string | null;
  /** Lets clients correct for a phone clock that is off. */
  serverTime: string;
}

// ---------------------------------------------------------------------------
// Acknowledgements: every client event is answered with one of these
// ---------------------------------------------------------------------------

export interface CatchResult {
  runnerId: string;
  runnersRemaining: number;
}

export interface WsError {
  code: ErrorCode;
  message: string;
}

export type Ack<T> = { ok: true; data: T } | { ok: false; error: WsError };

// ---------------------------------------------------------------------------
// Typed event maps, shared by the server and socket.io-client
// ---------------------------------------------------------------------------

export interface ClientToServerEvents {
  'match:subscribe': (
    payload: MatchSubscribePayload,
    ack: (res: Ack<MatchSnapshot>) => void,
  ) => void;
  'match:unsubscribe': (
    payload: MatchUnsubscribePayload,
    ack: (res: Ack<null>) => void,
  ) => void;
  'location:update': (
    payload: LocationUpdatePayload,
    ack: (res: Ack<{ at: string }>) => void,
  ) => void;
  /** A hunter starts a catch: the runner's phone shows the code. */
  /** The hunter gave up on a catch: the runner's phone hides the code. */
  'catch:cancel': (
    payload: CatchCancelPayload,
    ack: (res: Ack<null>) => void,
  ) => void;
  'catch:start': (
    payload: CatchStartPayload,
    ack: (res: Ack<{ expiresAt: string }>) => void,
  ) => void;
  /** A hunter types the code of the runner they tagged. */
  'catch:attempt': (
    payload: CatchAttemptPayload,
    ack: (res: Ack<CatchResult>) => void,
  ) => void;
}

export interface ServerToClientEvents {
  /** Any change to the match (players, teams, phase, catches). Full payload. */
  'match:updated': (match: MatchDto) => void;
  /** The host closed the lobby (to everyone but the host), or you were kicked. */
  'match:closed': (payload: MatchClosedPayload) => void;
  /** Live position of a teammate. */
  'player:position': (payload: PositionDto) => void;
  'ping:reveal': (payload: PingRevealPayload) => void;
  'ping:notice': (payload: PingNoticePayload) => void;
  /** To each runner when the match starts: their code (also in the snapshot). */
  'catch:code': (payload: CatchCodePayload) => void;
  /** To a runner: a hunter is catching you, show them your code. */
  'catch:requested': (payload: CatchRequestPayload) => void;
  /** To a runner: that hunter gave up, hide your code. */
  'catch:cancelled': (payload: CatchCancelledPayload) => void;
  'player:caught': (payload: PlayerCaughtPayload) => void;
  /** To everyone: a hunter typed too many wrong codes and is out. */
  'player:eliminated': (payload: PlayerEliminatedPayload) => void;
  'match:finished': (payload: MatchFinishedPayload) => void;
}
