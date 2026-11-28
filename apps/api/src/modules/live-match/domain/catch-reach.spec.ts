import type { PositionDto } from '@manhunt/types';
import { isInReach, runnersInReach } from './catch-reach.js';

const now = new Date('2026-01-01T12:00:30.000Z');
const at = (secondsAgo: number) =>
  new Date(now.getTime() - secondsAgo * 1000).toISOString();
/** ~111 km per degree of latitude. */
const position = (
  userId: string,
  metersNorth: number,
  secondsAgo = 0,
): PositionDto => ({
  userId,
  lat: 41.387 + metersNorth / 111_000,
  lng: 2.17,
  accuracy: 5,
  at: at(secondsAgo),
});

describe('isInReach', () => {
  const hunter = position('hunter', 0);

  it('is in reach within 25 m', () => {
    expect(isInReach(hunter, position('ana', 20), now)).toBe(true);
    expect(isInReach(hunter, position('ana', 30), now)).toBe(false);
  });

  it('needs a recent position from both', () => {
    expect(isInReach(hunter, position('ana', 5, 40), now)).toBe(false);
    expect(isInReach(position('hunter', 0, 40), position('ana', 5), now)).toBe(
      false,
    );
    expect(isInReach(null, position('ana', 5), now)).toBe(false);
  });
});

describe('runnersInReach', () => {
  it('lists only the runners close enough', () => {
    expect(
      runnersInReach(
        position('hunter', 0),
        [position('ana', 10), position('bob', 200), position('eva', 24)],
        now,
      ),
    ).toEqual(['ana', 'eva']);
  });
});
