import { z } from 'zod';
import type { EliminationReason, PlayerStatus, Team } from './enums.js';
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
 * Catching. Every runner gets a code when the match starts, which only they
 * see. A hunter who tags a runner types the code the runner shows them; the
 * server knows whose it is, so nobody needs to know anyone's name.
 */
export const CATCH_CODE_LENGTH = 4;
/** Wrong codes a hunter can type in a whole match. The last one eliminates them. */
export const MAX_WRONG_CODES = 5;
/**
 * A caught runner joins the hunters, but can only catch after this long, so a
 * runner hiding next to them has time to get away.
 */
export const JOIN_HUNT_DELAY_SECONDS = 30;

/** When a player can catch: right away, or a while after joining the hunters. */
export function canCatchFrom(player: {
  caughtAt: string | Date | null;
}): number {
  return player.caughtAt
    ? new Date(player.caughtAt).getTime() + JOIN_HUNT_DELAY_SECONDS * 1000
    : 0;
}

export const catchAttemptSchema = z.object({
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

/** A runner was caught: they join the hunters. */
export interface PlayerCaughtPayload {
  matchId: string;
  runnerId: string;
  hunterId: string;
  at: string;
  runnersRemaining: number;
}

/** A player broke a rule and is out of the match. */
export interface PlayerEliminatedPayload {
  matchId: string;
  userId: string;
  team: Team;
  reason: EliminationReason;
  at: string;
}

/**
 * To a player outside the play area: come back before `eliminatesAt` or
 * you're out (meanwhile, during the hunt, the other team sees you). Null:
 * back inside.
 */
export interface AreaWarningPayload {
  matchId: string;
  eliminatesAt: string | null;
}

/** To the other team: where a player outside the area is. Null: back inside, or out. */
export interface PlayerExposedPayload {
  matchId: string;
  userId: string;
  position: PositionDto | null;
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
  /** Latest known positions of the other hunters (hunters only: runners play alone). */
  teammates: PositionDto[];
  /** Latest ping (hunters only). */
  lastPing: PingRevealPayload | null;
  /** My code to show when I'm tagged (runners only). */
  myCatchCode: string | null;
  /** I'm outside the play area: come back before this. */
  outsideUntil: string | null;
  /** Players of the other team outside the area, where they are. */
  exposed: PositionDto[];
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
  /** A hunter types the code of the runner they tagged: the server knows whose it is. */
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
  /** Live position of another hunter (runners don't see each other). */
  'player:position': (payload: PositionDto) => void;
  'ping:reveal': (payload: PingRevealPayload) => void;
  'ping:notice': (payload: PingNoticePayload) => void;
  /** To each runner when the match starts: their code (also in the snapshot). */
  'catch:code': (payload: CatchCodePayload) => void;
  /** To everyone: a runner was caught and joins the hunters. */
  'player:caught': (payload: PlayerCaughtPayload) => void;
  /** To everyone: a player broke a rule and is out. */
  'player:eliminated': (payload: PlayerEliminatedPayload) => void;
  /** To a player who left the play area (or came back). */
  'area:warning': (payload: AreaWarningPayload) => void;
  /** To the other team, during the hunt: where a player outside the area is. */
  'player:exposed': (payload: PlayerExposedPayload) => void;
  'match:finished': (payload: MatchFinishedPayload) => void;
}
