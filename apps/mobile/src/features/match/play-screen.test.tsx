import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { useRealtime } from '@/features/realtime/realtime.store';
import { makeMatch, player } from '@/test-utils/fixtures';
import { showMatch } from '@/test-utils/stores';
import { PlayScreen } from './play-screen';

const fromNow = (ms: number) => new Date(Date.now() + ms).toISOString();

const liveMatch = (
  status: 'HIDING' | 'ACTIVE',
  runnerStatus: 'ALIVE' | 'CAUGHT' = 'ALIVE',
) =>
  makeMatch({
    status,
    startedAt: new Date().toISOString(),
    hidingEndsAt: fromNow(status === 'HIDING' ? 90_000 : -1_000),
    endsAt: fromNow(600_000),
    players: [
      player('host', 'HUNTER'),
      player('ana', 'RUNNER', { status: runnerStatus }),
    ],
  });

function renderAs(
  userId: string,
  match: ReturnType<typeof liveMatch>,
  extra: Parameters<typeof showMatch>[2] = {},
) {
  showMatch(match, userId, extra);
  return render(<PlayScreen />);
}

describe('PlayScreen', () => {
  it('hides the map from hunters during the hiding phase', async () => {
    await renderAs('host', liveMatch('HIDING'));

    expect(screen.getByText('The runners are hiding')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Catch' })).toBeNull();
  });

  it('shows runners the countdown to the hunt', async () => {
    await renderAs('ana', liveMatch('HIDING'));

    expect(screen.getByText('The hunt starts in')).toBeOnTheScreen();
    expect(screen.getByText('Runner')).toBeOnTheScreen();
    expect(screen.queryByText('The runners are hiding')).toBeNull();
  });

  it('lets hunters catch with the code the runner shows them', async () => {
    const catchRunner = jest.fn().mockResolvedValue({});
    await renderAs('host', liveMatch('ACTIVE'), { catchRunner });

    expect(screen.getByText('Not located yet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Catch' }));
    expect(screen.getByText('Catch ana')).toBeOnTheScreen();

    await fireEvent.changeText(
      screen.getByLabelText('The 4 digits on their screen'),
      '0427',
    );
    const buttons = screen.getAllByRole('button', { name: 'Catch' });
    await fireEvent.press(buttons[buttons.length - 1]!);
    await waitFor(() =>
      expect(catchRunner).toHaveBeenCalledWith('ana', '0427'),
    );
  });

  it('keeps the code sheet open after a wrong code, and says why', async () => {
    const catchRunner = jest
      .fn()
      .mockRejectedValue(new Error('Wrong code. 2 tries left'));
    await renderAs('host', liveMatch('ACTIVE'), { catchRunner });

    await fireEvent.press(screen.getByRole('button', { name: 'Catch' }));
    await fireEvent.changeText(
      screen.getByLabelText('The 4 digits on their screen'),
      '1111',
    );
    const buttons = screen.getAllByRole('button', { name: 'Catch' });
    await fireEvent.press(buttons[buttons.length - 1]!);

    expect(
      await screen.findByText('Wrong code. 2 tries left'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Catch ana')).toBeOnTheScreen();
  });

  it('shows runners their catch code', async () => {
    await renderAs('ana', liveMatch('ACTIVE'), { myCatchCode: '0427' });

    expect(screen.getByText('Your catch code')).toBeOnTheScreen();
    expect(screen.getByText('0427')).toBeOnTheScreen();
  });

  it('turns a caught runner into a spectator', async () => {
    await renderAs('ana', liveMatch('ACTIVE', 'CAUGHT'));

    expect(
      screen.getByText("You've been caught. You're now a spectator."),
    ).toBeOnTheScreen();
  });

  it('warns runners right after a ping', async () => {
    await renderAs('ana', liveMatch('ACTIVE'), {
      lastSpottedAt: new Date().toISOString(),
    });

    expect(
      screen.getByText('📡 The hunters just saw your position!'),
    ).toBeOnTheScreen();
  });

  it('warns when the connection drops', async () => {
    showMatch(liveMatch('ACTIVE'), 'ana');
    useRealtime.setState({ status: 'reconnecting' });
    await render(<PlayScreen />);

    expect(
      screen.getByText('Connection lost. Reconnecting…'),
    ).toBeOnTheScreen();
  });
});
