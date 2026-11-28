import { makeMatch, player } from '@/test-utils/fixtures';
import { playersNotReady } from './readiness';

const now = Date.parse('2026-01-01T12:00:00Z');
const located = (distance: number | null, secondsAgo = 0) => ({
  distanceFromHostMeters: distance,
  accuracy: 5,
  at: new Date(now - secondsAgo * 1000).toISOString(),
});

describe('lobby readiness', () => {
  const match = makeMatch({
    radiusMeters: 2000,
    players: [
      player('host', 'HUNTER', { lobbyLocation: located(null) }),
      player('ana', 'RUNNER', { lobbyLocation: located(20) }),
      // Inside the play area, but not next to the host
      player('marc', 'RUNNER', { lobbyLocation: located(300) }),
      player('lia', 'RUNNER'),
      player('joan', 'RUNNER', { lobbyLocation: located(5, 120) }),
    ],
  });

  it('finds who has no recent location or is not next to the host', () => {
    expect(
      playersNotReady(match, now).map((p) => [p.player.username, p.readiness]),
    ).toEqual([
      ['marc', 'far'],
      ['lia', 'noLocation'],
      ['joan', 'noLocation'],
    ]);
  });

  it('nobody is next to a host whose location is unknown or old', () => {
    const hostGone = makeMatch({
      players: [
        player('host', 'HUNTER', { lobbyLocation: located(null, 120) }),
        player('ana', 'RUNNER', { lobbyLocation: located(5) }),
      ],
    });
    expect(
      playersNotReady(hostGone, now).map((p) => [
        p.player.username,
        p.readiness,
      ]),
    ).toEqual([
      ['host', 'noLocation'],
      ['ana', 'noLocation'],
    ]);
  });
});
