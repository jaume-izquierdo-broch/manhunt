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

  it('when time runs out, the free runners win and each side is told so', async () => {
    const ended = match({ status: 'FINISHED', winnerTeam: 'RUNNER' });
    showMatch(ended, 'bob');
    await renderWithQueryClient(<ResultsScreen />);

    expect(screen.getByText('You win! 🎉')).toBeOnTheScreen();
    expect(screen.getByText('The runners win')).toBeOnTheScreen();
    expect(
      screen.getByText('Time ran out with 1 runner still free.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('1 catch')).toBeOnTheScreen();
    expect(screen.getByText('Caught by host')).toBeOnTheScreen();
    expect(screen.getByText('Survived')).toBeOnTheScreen();

    // Hunters are listed first, as in the lobby
    const labels = screen.getAllByText(/^(Hunters|Runners)$/);
    expect(labels.map((l) => l.props.children)).toEqual(['Hunters', 'Runners']);
    expect(screen.getByText('Winners')).toBeOnTheScreen();

    // Ana was caught, so she ends with the hunters
    showMatch(ended, 'ana');
    await renderWithQueryClient(<ResultsScreen />);
    expect(screen.getByText('You lose')).toBeOnTheScreen();
  });

  it('when every runner is caught, the hunters win', async () => {
    const live = match({});
    showMatch(
      {
        ...live,
        status: 'FINISHED',
        winnerTeam: 'HUNTER',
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
      },
      'host',
    );
    await renderWithQueryClient(<ResultsScreen />);

    expect(screen.getByText('You win! 🎉')).toBeOnTheScreen();
    expect(screen.getByText('The hunters win')).toBeOnTheScreen();
    expect(
      screen.getByText('Every runner was caught after 40 min of hunt.'),
    ).toBeOnTheScreen();
    // Ana was caught, then caught Bob herself
    expect(screen.getByText('Caught by host · 1 catch')).toBeOnTheScreen();
  });

  it('when the host ends it early, nobody wins', async () => {
    showMatch(match({ status: 'FINISHED', winnerTeam: null }), 'ana');
    await renderWithQueryClient(<ResultsScreen />);

    expect(screen.getByText('Match ended')).toBeOnTheScreen();
    expect(
      screen.getByText('The host ended the match early. Nobody wins.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Winners')).toBeNull();
  });
});
