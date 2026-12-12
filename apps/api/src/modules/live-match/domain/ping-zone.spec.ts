import type { PositionDto } from '@manhunt/types';
import { distanceMeters } from '../../../common/geo/geo.js';
import { zoneCenter } from './ping-zone.js';

const runner = (userId: string, lat = 41.39, lng = 2.17): PositionDto => ({
  userId,
  lat,
  lng,
  accuracy: 8,
  at: '2026-01-01T10:00:00.000Z',
});

describe('zoneCenter', () => {
  it('without a zone, the position is exact', () => {
    const exact = runner('a');
    expect(zoneCenter(exact, 'seed', 0)).toEqual(exact);
  });

  it('always keeps the runner inside the zone, and off its edge', () => {
    for (let i = 0; i < 200; i++) {
      const real = runner(`runner-${i}`);
      const center = zoneCenter(real, `seed-${i}`, 150);
      expect(distanceMeters(real, center)).toBeLessThanOrEqual(150 * 0.8 + 0.5);
    }
  });

  it('is the same for a runner on every ping', () => {
    const first = zoneCenter(runner('a'), 'seed', 100);
    const again = zoneCenter(runner('a'), 'seed', 100);
    expect(again).toEqual(first);
  });

  it('moves with the runner: the offset stays the same', () => {
    const a = runner('a', 41.39, 2.17);
    const b = runner('a', 41.3905, 2.1712);
    const ca = zoneCenter(a, 'seed', 100);
    const cb = zoneCenter(b, 'seed', 100);
    expect(ca.lat - a.lat).toBeCloseTo(cb.lat - b.lat, 9);
    expect(ca.lng - a.lng).toBeCloseTo(cb.lng - b.lng, 9);
  });

  it('differs between runners and between matches', () => {
    const a = zoneCenter(runner('a'), 'seed', 100);
    expect(zoneCenter(runner('b'), 'seed', 100)).not.toEqual(a);
    expect(zoneCenter(runner('a'), 'other', 100)).not.toEqual(a);
  });

  it('does not show the real accuracy', () => {
    expect(zoneCenter(runner('a'), 'seed', 100).accuracy).toBeNull();
  });

  it('spreads the offsets over the whole disc, not around the center', () => {
    const distances = Array.from({ length: 400 }, (_, i) => {
      const real = runner(`runner-${i}`);
      return distanceMeters(real, zoneCenter(real, 'seed', 100));
    });
    const inner = distances.filter((d) => d < 40).length;
    // Uniform over a disc of 80 m: a quarter of the offsets fall under 40 m.
    expect(inner / distances.length).toBeGreaterThan(0.18);
    expect(inner / distances.length).toBeLessThan(0.32);
  });
});
