import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { makeMatch, player } from '@/test-utils/fixtures';
import { signInAs } from '@/test-utils/stores';
import { useCreateLobby } from '@/features/lobby/lobby.queries';
import { useCurrentMatch } from '@/features/match/match.queries';
import { HomeScreen } from './home-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    dismissTo: jest.fn(),
  }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@/features/match/match.queries');
jest.mock('@/features/lobby/lobby.queries');
const currentMatch = jest.mocked(useCurrentMatch);
const createLobby = jest.fn();
jest.mocked(useCreateLobby).mockReturnValue({
  mutateAsync: createLobby,
  isPending: false,
} as unknown as ReturnType<typeof useCreateLobby>);

function withCurrentMatch(data: ReturnType<typeof makeMatch> | null) {
  currentMatch.mockReturnValue({
    data,
    isError: false,
    error: null,
    isRefetching: false,
    refetch: jest.fn(),
  } as unknown as ReturnType<typeof useCurrentMatch>);
}

const permission = jest.mocked(Location.getForegroundPermissionsAsync);
const request = jest.mocked(Location.requestForegroundPermissionsAsync);
const locationAnswer = (status: string) =>
  ({ status, canAskAgain: true }) as never;

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    signInAs('host');
    permission.mockResolvedValue(locationAnswer('granted'));
    request.mockResolvedValue(locationAnswer('granted'));
  });

  it('offers to create or join a match and explains the rules', async () => {
    withCurrentMatch(null);
    await render(<HomeScreen />);

    createLobby.mockResolvedValue(makeMatch());
    await fireEvent.press(screen.getByRole('button', { name: 'Create' }));
    expect(createLobby).toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/match/[id]',
      params: { id: 'm1' },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Join' }));
    expect(mockPush).toHaveBeenCalledWith('/join');

    for (const step of ['Hide', 'Ping', 'Catch', 'Win']) {
      expect(screen.getByText(step)).toBeOnTheScreen();
    }
    await fireEvent.press(screen.getByRole('link', { name: 'Full rules' }));
    expect(mockPush).toHaveBeenCalledWith('/rules');
  });

  it('does not create a match without the location', async () => {
    permission.mockResolvedValue(locationAnswer('undetermined'));
    request.mockResolvedValue(locationAnswer('denied'));
    withCurrentMatch(null);
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Create' }));

    expect(request).toHaveBeenCalled();
    expect(createLobby).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('reopens the open match only with the location', async () => {
    withCurrentMatch(makeMatch());
    await render(<HomeScreen />);
    const backToLobby = screen.getByRole('button', {
      name: 'Back to the lobby',
    });

    permission.mockResolvedValue(locationAnswer('undetermined'));
    request.mockResolvedValue(locationAnswer('denied'));
    await fireEvent.press(backToLobby);
    expect(mockPush).not.toHaveBeenCalled();

    request.mockResolvedValue(locationAnswer('granted'));
    await fireEvent.press(backToLobby);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/match/[id]',
      params: { id: 'm1' },
    });
  });

  it('tells a player who is out that the match goes on', async () => {
    withCurrentMatch(
      makeMatch({
        status: 'ACTIVE',
        players: [
          player('host', 'HUNTER', { status: 'ELIMINATED' }),
          player('ana', 'RUNNER'),
        ],
      }),
    );
    await render(<HomeScreen />);

    expect(screen.getByText("You're out")).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'See your result' }),
    ).toBeOnTheScreen();
  });

  it('shows the open match instead of the create and join actions', async () => {
    withCurrentMatch(makeMatch());
    await render(<HomeScreen />);

    expect(screen.getByText('IN LOBBY')).toBeOnTheScreen();
    expect(screen.getByText("You're the host")).toBeOnTheScreen();
    expect(screen.getByLabelText('Lobby code: ABC234')).toBeOnTheScreen();
    expect(screen.getByLabelText('Player: 1')).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Create' }),
    ).not.toBeOnTheScreen();
    expect(screen.getByText('How it works')).toBeOnTheScreen();
  });

  it('shows the clock, the catches and the next ping during the hunt', async () => {
    jest.useFakeTimers({ now: Date.parse('2026-01-01T10:10:00.000Z') });
    withCurrentMatch(
      makeMatch({
        status: 'ACTIVE',
        startedAt: '2026-01-01T10:00:00.000Z',
        hidingEndsAt: '2026-01-01T10:02:00.000Z',
        endsAt: '2026-01-01T10:32:00.000Z',
        players: [
          player('host', 'HUNTER'),
          player('ana', 'HUNTER', { caughtBy: 'host' }),
          player('bob', 'RUNNER'),
        ],
      }),
    );
    await render(<HomeScreen />);

    expect(screen.getByText('LIVE')).toBeOnTheScreen();
    expect(screen.getByText("You're a hunter")).toBeOnTheScreen();
    expect(screen.getByLabelText('Time left: 22:00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Caught: 1/2')).toBeOnTheScreen();
    // Pings every 2 min from 10:02: the next one is at 10:12.
    expect(screen.getByLabelText('Next ping: 02:00')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Back to the match' }),
    ).toBeOnTheScreen();
    jest.useRealTimers();
  });

  it('counts down to the hunt during the head start', async () => {
    jest.useFakeTimers({ now: Date.parse('2026-01-01T10:01:00.000Z') });
    signInAs('ana');
    withCurrentMatch(
      makeMatch({
        status: 'HIDING',
        startedAt: '2026-01-01T10:00:00.000Z',
        hidingEndsAt: '2026-01-01T10:02:00.000Z',
        endsAt: '2026-01-01T10:32:00.000Z',
        players: [player('host', 'HUNTER'), player('ana', 'RUNNER')],
      }),
    );
    await render(<HomeScreen />);

    expect(screen.getByText('HIDING')).toBeOnTheScreen();
    expect(screen.getByText("You're a runner")).toBeOnTheScreen();
    expect(screen.getByLabelText('Hunt starts: 01:00')).toBeOnTheScreen();
    jest.useRealTimers();
  });

  it('opens the settings from the header button', async () => {
    withCurrentMatch(null);
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
    expect(mockPush).toHaveBeenCalledWith('/settings');
  });
});
