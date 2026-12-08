import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { makeMatch } from '@/test-utils/fixtures';
import { renderWithQueryClient } from '@/test-utils/stores';
import { lobbyApi } from './lobby.api';
import { JoinLobbyScreen } from './join-lobby-screen';

const mockRouter = { replace: jest.fn(), push: jest.fn(), back: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('./lobby.api');
jest.mock('@/features/location/location-access.store', () => ({
  ensurePreciseLocation: jest.fn().mockResolvedValue(true),
}));
const lobby = jest.mocked(lobbyApi);

describe('JoinLobbyScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('joins with the code typed in', async () => {
    lobby.join.mockResolvedValue(makeMatch());
    await renderWithQueryClient(<JoinLobbyScreen />);

    await fireEvent.changeText(screen.getByLabelText('Lobby code'), 'abc234');
    await fireEvent.press(screen.getByRole('button', { name: 'Join match' }));

    await waitFor(() => expect(lobby.join).toHaveBeenCalledWith('ABC234'));
  });

  it('pastes a code, keeping only letters and digits', async () => {
    jest.mocked(Clipboard.getStringAsync).mockResolvedValue(' abc-234 ');
    await renderWithQueryClient(<JoinLobbyScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Paste code' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Lobby code').props.value).toBe('ABC234'),
    );
  });

  it('does not join with an incomplete code', async () => {
    await renderWithQueryClient(<JoinLobbyScreen />);

    await fireEvent.changeText(screen.getByLabelText('Lobby code'), 'AB');
    await fireEvent.press(screen.getByRole('button', { name: 'Join match' }));

    expect(lobby.join).not.toHaveBeenCalled();
  });

  it('goes back from the header', async () => {
    await renderWithQueryClient(<JoinLobbyScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    expect(mockRouter.back).toHaveBeenCalled();
  });
});
