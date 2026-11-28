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
    const startCatch = jest.fn().mockResolvedValue({});
    const cancelCatch = jest.fn().mockResolvedValue(null);
    const catchRunner = jest.fn().mockResolvedValue({});
    await renderAs('host', liveMatch('ACTIVE'), {
      startCatch,
      cancelCatch,
      catchRunner,
    });
    expect(
      screen.getByText('Tag one, then tap Catch: their phone shows a code.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Catch' })).toBeEnabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Catch' }));
    expect(startCatch).toHaveBeenCalledWith('ana');
    expect(await screen.findByText('Catch ana')).toBeOnTheScreen();

    await fireEvent.changeText(
      screen.getByLabelText('The 4 digits on their screen'),
      '0427',
    );
    const buttons = screen.getAllByRole('button', { name: 'Catch' });
    await fireEvent.press(buttons[buttons.length - 1]!);
    await waitFor(() =>
      expect(catchRunner).toHaveBeenCalledWith('ana', '0427'),
    );
    await waitFor(() => expect(screen.queryByText('Catch ana')).toBeNull());
    expect(cancelCatch).not.toHaveBeenCalled();
  });

  it('closing the code sheet gives up, so the runner hides the code', async () => {
    const cancelCatch = jest.fn().mockResolvedValue(null);
    await renderAs('host', liveMatch('ACTIVE'), {
      startCatch: jest.fn().mockResolvedValue({}),
      cancelCatch,
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Catch' }));
    await screen.findByText('Catch ana');
    await fireEvent.press(screen.getByLabelText('Close'));

    await waitFor(() => expect(cancelCatch).toHaveBeenCalledWith('ana'));
    await waitFor(() => expect(screen.queryByText('Catch ana')).toBeNull());
  });

  it('keeps the code sheet open after a wrong code, and says why', async () => {
    const catchRunner = jest
      .fn()
      .mockRejectedValue(new Error('Wrong code. 2 tries left'));
    await renderAs('host', liveMatch('ACTIVE'), {
      startCatch: jest.fn().mockResolvedValue({}),
      catchRunner,
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Catch' }));
    await screen.findByText('Catch ana');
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

  it('shows runners their code only while a hunter is catching them', async () => {
    await renderAs('ana', liveMatch('ACTIVE'), { myCatchCode: '0427' });
    expect(screen.queryByText('0427')).toBeNull();

    await renderAs('ana', liveMatch('ACTIVE'), {
      myCatchCode: '0427',
      catchRequest: {
        matchId: 'm1',
        hunterId: 'host',
        expiresAt: fromNow(60_000),
      },
    });
    expect(screen.getByText('host is catching you')).toBeOnTheScreen();
    expect(screen.getByText('0427')).toBeOnTheScreen();
  });

  it('hides the code again once the request expires', async () => {
    await renderAs('ana', liveMatch('ACTIVE'), {
      myCatchCode: '0427',
      catchRequest: {
        matchId: 'm1',
        hunterId: 'host',
        expiresAt: fromNow(-1_000),
      },
    });
    expect(screen.queryByText('0427')).toBeNull();
  });

  it('an eliminated hunter only watches', async () => {
    const match = liveMatch('ACTIVE');
    await renderAs('host', {
      ...match,
      players: match.players.map((p) =>
        p.userId === 'host' ? { ...p, status: 'ELIMINATED' as const } : p,
      ),
    });

    expect(
      screen.getByText(
        "Too many wrong codes: you're out. You're now a spectator.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Catch' })).toBeNull();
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
