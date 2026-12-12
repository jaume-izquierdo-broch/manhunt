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
  it('hunters: hold position, the countdown, the runners hiding and the first ping', async () => {
    await render(
      <HidingScreen
        match={hiding()}
        myTeam="HUNTER"
        now={now}
        myPosition={null}
      />,
    );

    expect(screen.getByText('Hunter')).toBeOnTheScreen();
    expect(screen.getByText('Hiding')).toBeOnTheScreen();
    expect(screen.getByText('Hunt starts in')).toBeOnTheScreen();
    expect(screen.getByLabelText('Countdown')).toHaveTextContent('01:30');
    expect(screen.getByText('Hold your')).toBeOnTheScreen();
    expect(screen.getByText('position.')).toBeOnTheScreen();
    expect(screen.getByText('Runners hiding')).toBeOnTheScreen();
    expect(screen.getByText('2')).toBeOnTheScreen();
    expect(screen.getByText('600 m')).toBeOnTheScreen();
    expect(screen.getByText('At start')).toBeOnTheScreen();
  });

  it('runners: put distance, and how far they are from the start', async () => {
    // About 140 m north of the center of the area
    const myPosition = { lat: 41.39126, lng: 2.17, accuracy: 5, at: now };
    await render(
      <HidingScreen
        match={hiding()}
        myTeam="RUNNER"
        now={now}
        myPosition={myPosition}
      />,
    );

    expect(screen.getByText('Hunters released in')).toBeOnTheScreen();
    expect(screen.getByText('Run.')).toBeOnTheScreen();
    expect(screen.getByText('Put distance.')).toBeOnTheScreen();
    expect(screen.getByText('From start')).toBeOnTheScreen();
    expect(screen.getByText('140 m')).toBeOnTheScreen();
  });

  it('runners without a position yet see a dash, not a made-up distance', async () => {
    await render(
      <HidingScreen
        match={hiding()}
        myTeam="RUNNER"
        now={now}
        myPosition={null}
      />,
    );
    expect(screen.getByText('—')).toBeOnTheScreen();
  });

  it('with a ping zone, says the hunters see an area', async () => {
    await render(
      <HidingScreen
        match={hiding({ pingRadiusMeters: 100 })}
        myTeam="RUNNER"
        now={now}
        myPosition={null}
      />,
    );
    expect(screen.getByText(/the area you are in/)).toBeOnTheScreen();
  });
});
