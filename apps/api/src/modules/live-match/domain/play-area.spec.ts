import type { PositionDto } from '@manhunt/types';
import { isOutsideArea } from './play-area.js';

const area = { lat: 41.387, lng: 2.17, radiusMeters: 500 };
/** ~111 km per degree of latitude. */
const at = (metersNorth: number, accuracy: number | null = 5): PositionDto => ({
  userId: 'ana',
  lat: area.lat + metersNorth / 111_000,
  lng: area.lng,
  accuracy,
  at: '2026-01-01T12:00:00.000Z',
});

describe('isOutsideArea', () => {
  it('is inside within the radius', () => {
    expect(isOutsideArea(at(400), area)).toBe(false);
    expect(isOutsideArea(at(600), area)).toBe(true);
  });

  it('forgives GPS error at the edge, up to 50 m', () => {
    expect(isOutsideArea(at(530, 40), area)).toBe(false);
    expect(isOutsideArea(at(580, 200), area)).toBe(true);
  });
});
