import { render, screen } from '@testing-library/react-native';
import { makeMatch, player } from '@/test-utils/fixtures';
import { MatchHud } from './match-hud';

const now = Date.parse('2026-01-01T10:00:00Z');
const at = (seconds: number) => new Date(now + seconds * 1000).toISOString();

const players = [
  player('host', 'HUNTER'),
  player('ana', 'RUNNER'),
  // Caught: a hunter now, still counted among the runners who started
  player('bob', 'HUNTER', { caughtBy: 'host', caughtAt: at(-600) }),
];

describe('MatchHud', () => {
  it('while hiding: the phase, my role, the hunt countdown and the first ping', async () => {
    const match = makeMatch({
      status: 'HIDING',
      startedAt: at(-60),
      hidingEndsAt: at(90),
      endsAt: at(1890),
      players,
    });
    await render(<MatchHud match={match} myTeam="RUNNER" now={now} />);

    expect(screen.getByText('Hiding')).toBeOnTheScreen();
    expect(screen.getByText('Runner')).toBeOnTheScreen();
    expect(screen.getByText('The hunt starts in')).toBeOnTheScreen();
    expect(screen.getByLabelText('Countdown')).toHaveTextContent('01:30');
    expect(screen.getByText('1 / 2')).toBeOnTheScreen();
    expect(screen.getByText('At the start')).toBeOnTheScreen();
  });

  it('while hunting: the time left and the next ping', async () => {
    const match = makeMatch({
      status: 'ACTIVE',
      startedAt: at(-300),
      hidingEndsAt: at(-200),
      endsAt: at(1000),
      pingIntervalSeconds: 120,
      players,
    });
    await render(<MatchHud match={match} myTeam="HUNTER" now={now} />);

    expect(screen.getByText('Hunting')).toBeOnTheScreen();
    expect(screen.getByText('Hunter')).toBeOnTheScreen();
    expect(screen.getByText('Time left')).toBeOnTheScreen();
    expect(screen.getByLabelText('Countdown')).toHaveTextContent('16:40');
    // Pings at -200 s, +40 s, +160 s…
    expect(screen.getByText('00:40')).toBeOnTheScreen();
  });

  it('says when no ping is left before the end', async () => {
    const match = makeMatch({
      status: 'ACTIVE',
      startedAt: at(-300),
      hidingEndsAt: at(-200),
      endsAt: at(30),
      pingIntervalSeconds: 120,
      players,
    });
    await render(<MatchHud match={match} myTeam="HUNTER" now={now} />);

    expect(screen.getByText('None left')).toBeOnTheScreen();
  });
});
