import { screen } from '@testing-library/react-native';
import type { MatchDto } from '@manhunt/types';
import { makeMatch, player } from '@/test-utils/fixtures';
import { renderWithQueryClient, showMatch } from '@/test-utils/stores';
import { ResultsScreen } from './results-screen';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    dismissTo: jest.fn(),
  }),
}));

const match = (overrides: Partial<MatchDto>) =>
  makeMatch({
    startedAt: '2026-01-01T10:00:00.000Z',
    hidingEndsAt: '2026-01-01T10:01:00.000Z',
    endsAt: '2026-01-01T11:01:00.000Z',
    players: [
      player('host', 'HUNTER'),
      // Caught by the host: she hunts with them now
      player('ana', 'HUNTER', {
        caughtBy: 'host',
        caughtAt: '2026-01-01T10:24:00.000Z',
      }),
      player('bob', 'RUNNER'),
    ],
    ...overrides,
  });

describe('ResultsScreen', () => {
  it('a host who is out can still end the match', async () => {
    const live = match({ status: 'ACTIVE', hostId: 'ana' });
    showMatch(live, 'ana');
    await renderWithQueryClient(<ResultsScreen />);

    expect(screen.getByRole('button', { name: 'End match' })).toBeOnTheScreen();
  });

  it('a player out for leaving the area is told why', async () => {
    const live = match({ status: 'ACTIVE' });
    showMatch(
      {
        ...live,
        players: live.players.map((p) =>
          p.userId === 'bob'
            ? {
                ...p,
                status: 'ELIMINATED' as const,
                eliminatedReason: 'LEFT_AREA' as const,
                eliminatedAt: '2026-01-01T10:06:00.000Z',
              }
            : p,
        ),
      },
      'bob',
    );
    await renderWithQueryClient(<ResultsScreen />);

    expect(screen.getByText("You're out")).toBeOnTheScreen();
    // Still in the match until it ends: no way home yet.
    expect(
      screen.queryByRole('button', { name: 'Back to home' }),
    ).not.toBeOnTheScreen();
    expect(
      screen.getByText(
        'You left the play area and didn’t come back in time after 5 min of hunt.',
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByText(
        "The match is still going. You'll see who won here when it ends.",
      ),
    ).toBeOnTheScreen();
    // Nothing about the others
    expect(screen.queryByText('ana')).toBeNull();
    expect(screen.queryByRole('button', { name: 'End match' })).toBeNull();
  });

  /** Rows in the order they're shown. */
  const rowOrder = () =>
    screen
      .getAllByLabelText(/^Player /)
      .map((row) => row.props.accessibilityLabel);

  it('when time runs out: the runners win, and everyone sees their own story', async () => {
    const ended = match({ status: 'FINISHED', winnerTeam: 'RUNNER' });
    showMatch(ended, 'bob');
    await renderWithQueryClient(<ResultsScreen />);

    expect(screen.getByText('Runners win')).toBeOnTheScreen();
    expect(
      screen.getByText('Time ran out with 1 runner still free.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByText('You stayed free until the end.'),
    ).toBeOnTheScreen();

    // By the team they started on: the free runner first, then the caught one
    expect(rowOrder()).toEqual(['Player host', 'Player bob', 'Player ana']);
    expect(screen.getByText('1 catch')).toBeOnTheScreen();
    expect(screen.getByText('Survived the hunt')).toBeOnTheScreen();
    expect(screen.getByText('Caught at 23:00 by host')).toBeOnTheScreen();

    // Ana was caught: no "you win" or "you lose", just what happened to her
    showMatch(ended, 'ana');
    await renderWithQueryClient(<ResultsScreen />);
    expect(screen.getByText('host caught you after 23 min.')).toBeOnTheScreen();
  });

  it('when every runner is caught: the hunters win, even if the last one is a hunter now', async () => {
    const live = match({});
    const ended = {
      ...live,
      status: 'FINISHED' as const,
      winnerTeam: 'HUNTER' as const,
      endedAt: '2026-01-01T10:41:00.000Z',
      players: live.players.map((p) =>
        p.userId === 'bob'
          ? {
              ...p,
              team: 'HUNTER' as const,
              caughtBy: 'ana',
              caughtAt: '2026-01-01T10:41:00.000Z',
            }
          : p,
      ),
    };
    showMatch(ended, 'bob');
    await renderWithQueryClient(<ResultsScreen />);

    expect(screen.getByText('Hunters win')).toBeOnTheScreen();
    expect(
      screen.getByText('Every runner was caught after 40 min of hunt.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('ana caught you after 40 min.')).toBeOnTheScreen();
    // The figures: the hunt lasted 40 min, both runners were caught
    expect(screen.getByLabelText('Time played')).toHaveTextContent('40:00');
    expect(screen.getByLabelText('Runners caught')).toHaveTextContent('2/2');
    // Both still listed as runners: the one who lasted longer first
    expect(rowOrder()).toEqual(['Player host', 'Player bob', 'Player ana']);
    expect(
      screen.getByText('Caught at 23:00 by host · 1 catch'),
    ).toBeOnTheScreen();

    showMatch(ended, 'ana');
    await renderWithQueryClient(<ResultsScreen />);
    expect(
      screen.getByText(
        'host caught you after 23 min; then you caught 1 runner.',
      ),
    ).toBeOnTheScreen();
  });

  it('each team is ordered by how well they did', async () => {
    const at = (min: number) =>
      `2026-01-01T10:${String(min).padStart(2, '0')}:00.000Z`;
    const ended = match({
      status: 'FINISHED',
      winnerTeam: 'RUNNER',
      endedAt: at(59),
      players: [
        player('h1', 'HUNTER'),
        player('h2', 'HUNTER'),
        player('h3', 'HUNTER'),
        // h2 caught two, h3 one, h1 none
        player('r1', 'RUNNER', { caughtBy: 'h2', caughtAt: at(10) }),
        player('r2', 'RUNNER', { caughtBy: 'h2', caughtAt: at(30) }),
        player('r3', 'RUNNER', { caughtBy: 'h3', caughtAt: at(50) }),
        // Never caught, free at the end
        player('r4', 'RUNNER'),
      ],
    });
    showMatch(ended, 'h1');
    await renderWithQueryClient(<ResultsScreen />);

    expect(rowOrder()).toEqual([
      'Player h2',
      'Player h3',
      'Player h1',
      // Free, then the one caught last, down to the first one caught
      'Player r4',
      'Player r3',
      'Player r2',
      'Player r1',
    ]);
  });

  it('when the host ends it early, nobody wins', async () => {
    showMatch(match({ status: 'FINISHED', winnerTeam: null }), 'host');
    await renderWithQueryClient(<ResultsScreen />);

    expect(screen.getByText('Match ended')).toBeOnTheScreen();
    expect(
      screen.getByText('The host ended it early. Nobody wins.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('You caught 1 runner.')).toBeOnTheScreen();
    expect(screen.getByText('Still free')).toBeOnTheScreen();
  });
});
