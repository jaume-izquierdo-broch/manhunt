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
      player('ana', 'RUNNER', {
        status: 'CAUGHT',
        caughtBy: 'host',
        caughtAt: '2026-01-01T10:24:00.000Z',
      }),
      player('bob', 'RUNNER'),
    ],
    ...overrides,
  });

describe('ResultsScreen', () => {
  it('a caught runner sees only their own result while the others play on', async () => {
    showMatch(match({ status: 'ACTIVE' }), 'ana');
    await renderWithQueryClient(<ResultsScreen />);

    expect(screen.getByText('Caught!')).toBeOnTheScreen();
    expect(
      screen.getByText('host caught you after 23 min of hunt.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByText(
        "The match is still going. You'll see who won here when it ends.",
      ),
    ).toBeOnTheScreen();
    // Nothing about the others
    expect(screen.queryByText('bob')).toBeNull();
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
  });

  it('when the match ends, everyone sees who won and what happened', async () => {
    showMatch(match({ status: 'FINISHED', winnerTeam: 'RUNNER' }), 'ana');
    await renderWithQueryClient(<ResultsScreen />);

    expect(screen.getByText('Runners win!')).toBeOnTheScreen();
    expect(screen.getByText('Caught by host')).toBeOnTheScreen();
    expect(screen.getByText('Survived')).toBeOnTheScreen();
  });
});
