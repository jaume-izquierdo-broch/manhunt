export const Team = {
  HUNTER: 'HUNTER',
  RUNNER: 'RUNNER',
} as const;
export type Team = (typeof Team)[keyof typeof Team];

export const MatchStatus = {
  LOBBY: 'LOBBY',
  HIDING: 'HIDING',
  ACTIVE: 'ACTIVE',
  FINISHED: 'FINISHED',
} as const;
export type MatchStatus = (typeof MatchStatus)[keyof typeof MatchStatus];

export const LIVE_MATCH_STATUSES = [
  MatchStatus.HIDING,
  MatchStatus.ACTIVE,
] as const;

/** Hiding or hunting: the match is being played. */
export const isLiveStatus = (status: MatchStatus | undefined): boolean =>
  LIVE_MATCH_STATUSES.some((s) => s === status);

/** Statuses that keep a player busy: they can't join another match. */
export const OPEN_MATCH_STATUSES = [
  MatchStatus.LOBBY,
  MatchStatus.HIDING,
  MatchStatus.ACTIVE,
] as const;

/**
 * ALIVE: playing (a caught runner keeps playing as a hunter).
 * ELIMINATED: out for breaking a rule (see `EliminationReason`).
 */
export const PlayerStatus = {
  ALIVE: 'ALIVE',
  ELIMINATED: 'ELIMINATED',
} as const;
export type PlayerStatus = (typeof PlayerStatus)[keyof typeof PlayerStatus];

export const EliminationReason = {
  WRONG_CODES: 'WRONG_CODES',
  LEFT_AREA: 'LEFT_AREA',
  /** The player left the match on their own. */
  LEFT_MATCH: 'LEFT_MATCH',
} as const;
export type EliminationReason =
  (typeof EliminationReason)[keyof typeof EliminationReason];
