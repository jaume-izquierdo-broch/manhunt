import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { makeMatch, player } from '@/test-utils/fixtures';
import { signInAs } from '@/test-utils/stores';
import { useCreateLobby } from '@/features/lobby/lobby.queries';
import {
  useCurrentMatch,
  useReadCurrentMatchId,
} from '@/features/match/match.queries';
import { HomeScreen } from './home-screen';

const mockPush = jest.fn();
const mockRouter = { push: mockPush, replace: jest.fn(), dismissTo: jest.fn() };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  // The screen is always focused in these tests.
  useFocusEffect: (effect: () => void) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/features/match/match.queries');
jest.mock('@/features/lobby/lobby.queries');
const currentMatch = jest.mocked(useCurrentMatch);
const createLobby = jest.fn();
jest.mocked(useCreateLobby).mockReturnValue({
  mutateAsync: createLobby,
  isPending: false,
} as unknown as ReturnType<typeof useCreateLobby>);

const readCurrentMatchId = jest.mocked(useReadCurrentMatchId);

function withCurrentMatch(data: ReturnType<typeof makeMatch> | null) {
  readCurrentMatchId.mockReturnValue(() => data?.id);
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

  it('sends a user with an open match straight back to it', async () => {
    withCurrentMatch(
      makeMatch({ status: 'ACTIVE', players: [player('host', 'HUNTER')] }),
    );
    await render(<HomeScreen />);

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/match/[id]',
      params: { id: 'm1' },
    });
    expect(
      screen.queryByRole('button', { name: 'Create' }),
    ).not.toBeOnTheScreen();
  });

  it('does not send you back to a match you just left', async () => {
    // The screen still has the match; the cache was already cleared.
    withCurrentMatch(makeMatch());
    readCurrentMatchId.mockReturnValue(() => undefined);
    await render(<HomeScreen />);

    expect(mockPush).not.toHaveBeenCalled();
  });

  it('opens the settings from the header button', async () => {
    withCurrentMatch(null);
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
    expect(mockPush).toHaveBeenCalledWith('/settings');
  });
});
