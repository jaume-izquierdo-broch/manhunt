// Pure rule for the play area: no database or network access.
import { type PlayArea, type PositionDto, Team } from '@manhunt/types';
import { distanceMeters } from '../../../common/geo/geo.js';

/** GPS error forgiven at the edge of the area. */
const MAX_ACCURACY_ALLOWANCE_METERS = 50;

/** Outside the circle, giving the benefit of the doubt for GPS error (up to a limit). */
export function isOutsideArea(position: PositionDto, area: PlayArea): boolean {
  const allowance = Math.min(
    position.accuracy ?? 0,
    MAX_ACCURACY_ALLOWANCE_METERS,
  );
  return distanceMeters(position, area) - allowance > area.radiusMeters;
}

export const otherTeam = (team: Team): Team =>
  team === Team.HUNTER ? Team.RUNNER : Team.HUNTER;
