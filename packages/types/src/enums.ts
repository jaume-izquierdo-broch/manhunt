export const Team = {
  HUNTER: 'HUNTER',
  RUNNER: 'RUNNER',
} as const;
export type Team = (typeof Team)[keyof typeof Team];

/**
 * Match lifecycle:
 * LOBBY (players join, the host sets the rules) -> HIDING (runners' head start) -> ACTIVE (the hunt) -> FINISHED
 */
export const MatchStatus = {
  LOBBY: 'LOBBY',
  HIDING: 'HIDING',
  ACTIVE: 'ACTIVE',
  FINISHED: 'FINISHED',
} as const;
export type MatchStatus = (typeof MatchStatus)[keyof typeof MatchStatus];

/** Statuses in which the match is being played (its timers are running). */
export const LIVE_MATCH_STATUSES = [
  MatchStatus.HIDING,
  MatchStatus.ACTIVE,
] as const;

/** Statuses that keep a player busy: they cannot join another match. */
export const OPEN_MATCH_STATUSES = [
  MatchStatus.LOBBY,
  MatchStatus.HIDING,
  MatchStatus.ACTIVE,
] as const;

/**
 * ALIVE: playing. CAUGHT: a runner who was caught. ELIMINATED: out for
 * breaking a rule (see `EliminationReason`). Anyone not ALIVE is out of the
 * match: they see their own result and nothing else until it ends.
 */
export const PlayerStatus = {
  ALIVE: 'ALIVE',
  CAUGHT: 'CAUGHT',
  ELIMINATED: 'ELIMINATED',
} as const;
export type PlayerStatus = (typeof PlayerStatus)[keyof typeof PlayerStatus];

export const EliminationReason = {
  /** A hunter typed too many wrong catch codes. */
  WRONG_CODES: 'WRONG_CODES',
  /** Left the play area and didn't come back in time. */
  LEFT_AREA: 'LEFT_AREA',
} as const;
export type EliminationReason =
  (typeof EliminationReason)[keyof typeof EliminationReason];
