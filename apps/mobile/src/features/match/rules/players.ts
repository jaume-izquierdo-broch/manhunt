// Questions about the players of a match. Pure functions: no state, no network.
import {
  type MatchDto,
  MatchStatus,
  type PlayerDto,
  PlayerStatus,
  Team,
} from '@manhunt/types';
import { i18n } from '@/i18n';

/** Hiding or hunting: the phases where GPS and the map matter. */
export const isLive = (status: MatchStatus | undefined) =>
  status === MatchStatus.HIDING || status === MatchStatus.ACTIVE;

export function playersOfTeam(match: MatchDto, team: Team): PlayerDto[] {
  return match.players.filter((p) => p.team === team);
}

export function aliveRunners(match: MatchDto): PlayerDto[] {
  return match.players.filter(
    (p) => p.team === Team.RUNNER && p.status === PlayerStatus.ALIVE,
  );
}

/** The hunters from the start (not the runners who joined them when caught). */
export function startedAsHunters(match: MatchDto): PlayerDto[] {
  return match.players.filter(
    (p) => p.team === Team.HUNTER && p.caughtBy === null,
  );
}

/** Everyone who started as a runner: the free ones, and the caught ones now hunting. */
export function startedAsRunners(match: MatchDto): PlayerDto[] {
  return match.players.filter(
    (p) => p.team === Team.RUNNER || p.caughtBy !== null,
  );
}

/** How many runners this player caught. */
export function catchesBy(match: MatchDto, userId: string): number {
  return match.players.filter((p) => p.caughtBy === userId).length;
}

export function playerName(match: MatchDto | null, userId: string): string {
  return (
    match?.players.find((p) => p.userId === userId)?.username ??
    i18n.t('match.someone')
  );
}

/** A match can only start with at least one hunter and one runner. */
export function hasBalancedTeams(match: MatchDto): boolean {
  return (
    playersOfTeam(match, Team.HUNTER).length > 0 &&
    playersOfTeam(match, Team.RUNNER).length > 0
  );
}
