// Pure rule for who a hunter can catch: no database or network access.
import { CATCH_RANGE_METERS, type PositionDto } from '@manhunt/types';
import { distanceMeters } from '../../../common/geo/geo.js';

/** Older positions don't say where someone is now. Phones report every 3-10 s. */
export const MAX_POSITION_AGE_MS = 30_000;

/**
 * Whether both have a recent position and are within catching range. Phone
 * GPS is off by 5-20 m, so the range is generous; the code proves the tag.
 */
export function isInReach(
  hunter: PositionDto | null,
  runner: PositionDto | null,
  now: Date,
): boolean {
  const isFresh = (p: PositionDto | null): p is PositionDto =>
    !!p && now.getTime() - Date.parse(p.at) <= MAX_POSITION_AGE_MS;
  return (
    isFresh(hunter) &&
    isFresh(runner) &&
    distanceMeters(hunter, runner) <= CATCH_RANGE_METERS
  );
}

/** The runners a hunter can catch right now. */
export function runnersInReach(
  hunter: PositionDto | null,
  runners: PositionDto[],
  now: Date,
): string[] {
  return runners
    .filter((runner) => isInReach(hunter, runner, now))
    .map((runner) => runner.userId);
}
