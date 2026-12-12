// Pure rule for ping zones: no database or network access.
import { createHmac } from 'node:crypto';
import type { PositionDto } from '@manhunt/types';
import { offsetByMeters } from '../../../common/geo/geo.js';

/**
 * How far from the center the runner can be, as a share of the radius. Short
 * of the whole radius so the runner is never on the edge of their own zone.
 */
const MAX_OFFSET_SHARE = 0.8;

/**
 * Where a runner's ping zone is centered: their real position moved by a
 * fixed offset, so the zone holds them but doesn't center on them.
 *
 * The offset comes from the match's secret seed and the runner's id, so it is
 * the same on every ping: averaging pings can't find the runner, and no one
 * outside the server can work it out. The distance takes the square root of a
 * uniform number so the offsets spread evenly over the disc, not clustered at
 * its center.
 */
export function zoneCenter(
  position: PositionDto,
  seed: string,
  radiusMeters: number,
): PositionDto {
  if (radiusMeters <= 0) return position;

  const digest = createHmac('sha256', seed).update(position.userId).digest();
  const unit = (offset: number) => digest.readUInt32BE(offset) / 2 ** 32;
  const distance = MAX_OFFSET_SHARE * radiusMeters * Math.sqrt(unit(0));
  const angle = 2 * Math.PI * unit(4);

  const center = offsetByMeters(
    position,
    distance * Math.cos(angle),
    distance * Math.sin(angle),
  );
  // The accuracy of the real fix would say how far off the center is.
  return { ...position, ...center, accuracy: null };
}
