import { render, screen } from '@testing-library/react-native';
import { makeMatch, player } from '@/test-utils/fixtures';
import { HidingScreen } from './hiding-screen';

const now = Date.parse('2026-01-01T10:00:00Z');
const at = (seconds: number) => new Date(now + seconds * 1000).toISOString();

const hiding = (overrides = {}) =>
  makeMatch({
    status: 'HIDING',
    startedAt: at(-60),
    hidingEndsAt: at(90),
    endsAt: at(1890),
    radiusMeters: 600,
    playArea: { lat: 41.39, lng: 2.17, radiusMeters: 600 },
    players: [
      player('host', 'HUNTER'),
      player('ana', 'RUNNER'),
      player('bob', 'RUNNER'),
    ],
    ...overrides,
  });

describe('HidingScreen', () => {
  it('the HUD, hold position and the countdown', async () => {
    await render(<HidingScreen match={hiding()} now={now} />);

    expect(screen.getByText('Hunter')).toBeOnTheScreen();
    expect(screen.getByText('Hiding')).toBeOnTheScreen();
    expect(screen.getByText('Hunt starts in')).toBeOnTheScreen();
    // the ring and the HUD show the same countdown
    for (const countdown of screen.getAllByLabelText('Countdown')) {
      expect(countdown).toHaveTextContent('01:30');
    }
    expect(screen.getByText('Hold your')).toBeOnTheScreen();
    expect(screen.getByText('position.')).toBeOnTheScreen();
    expect(screen.getByText('Hunters in')).toBeOnTheScreen();
    expect(screen.getByText('Free runners')).toBeOnTheScreen();
    expect(screen.getByText('Next ping')).toBeOnTheScreen();
  });

  it('with a ping zone, says they will see where each one is', async () => {
    await render(
      <HidingScreen match={hiding({ pingRadiusMeters: 100 })} now={now} />,
    );
    expect(screen.getByText(/where each one is/)).toBeOnTheScreen();
  });
});
