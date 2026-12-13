import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, Keyboard } from 'react-native';
import { useRealtime } from '@/features/realtime/realtime.store';
import { GameActionError } from '@/features/realtime/socket';
import { makeMatch, player } from '@/test-utils/fixtures';
import { renderWithQueryClient, showMatch } from '@/test-utils/stores';
import { matchApi } from './match.api';
import { PlayScreen } from './play-screen';

const mockRouter = { dismissTo: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('./match.api');
const api = jest.mocked(matchApi);

const fromNow = (ms: number) => new Date(Date.now() + ms).toISOString();

const liveMatch = (status: 'HIDING' | 'ACTIVE') =>
  makeMatch({
    status,
    startedAt: new Date().toISOString(),
    hidingEndsAt: fromNow(status === 'HIDING' ? 90_000 : -1_000),
    endsAt: fromNow(600_000),
    players: [player('host', 'HUNTER'), player('ana', 'RUNNER')],
  });

function renderAs(
  userId: string,
  match: ReturnType<typeof liveMatch>,
  extra: Parameters<typeof showMatch>[2] = {},
) {
  showMatch(match, userId, extra);
  return renderWithQueryClient(<PlayScreen />);
}

describe('PlayScreen', () => {
  describe('a runner who is caught', () => {
    const caughtAt = new Date().toISOString();
    const match = {
      ...liveMatch('ACTIVE'),
      players: [
        player('host', 'HUNTER'),
        player('ana', 'HUNTER', { caughtBy: 'host', caughtAt }),
        player('bob', 'RUNNER'),
      ],
    };
    const lastCatch = {
      matchId: match.id,
      runnerId: 'ana',
      hunterId: 'host',
      at: caughtAt,
      runnersRemaining: 1,
    };

    it('hunts too, after a short wait', async () => {
      await renderAs('ana', match, { lastCatch });

      expect(screen.getByText('You’ve been caught')).toBeOnTheScreen();
      expect(screen.getByText('Hunter')).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: 'Catch in 30 s' }),
      ).toBeDisabled();
    });

    it('everyone is told they join the hunters', async () => {
      await renderAs('bob', match, { lastCatch });

      expect(screen.getByText('ana was caught')).toBeOnTheScreen();
    });
  });

  describe('the match menu', () => {
    const openMenu = () =>
      fireEvent.press(screen.getByRole('button', { name: 'Match menu' }));

    it('the host can only end the match', async () => {
      await renderAs('host', liveMatch('ACTIVE'));
      expect(screen.queryByRole('button', { name: 'End match' })).toBeNull();

      await openMenu();
      expect(
        screen.getByRole('button', { name: 'End match' }),
      ).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Leave match' })).toBeNull();
    });

    it('everyone else can only leave it', async () => {
      await renderAs('ana', liveMatch('ACTIVE'));
      await openMenu();

      expect(
        screen.getByRole('button', { name: 'Leave match' }),
      ).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'End match' })).toBeNull();
    });

    it('is also there while hiding', async () => {
      await renderAs('ana', liveMatch('HIDING'));
      await openMenu();
      expect(
        screen.getByRole('button', { name: 'Leave match' }),
      ).toBeOnTheScreen();
    });

    it('leaving asks first, then goes home', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      api.leave.mockResolvedValue(undefined);
      await renderAs('ana', liveMatch('ACTIVE'));
      await openMenu();
      await fireEvent.press(
        screen.getByRole('button', { name: 'Leave match' }),
      );

      expect(alert).toHaveBeenCalledWith(
        'Leave the match?',
        expect.any(String),
        expect.any(Array),
      );
      expect(api.leave).not.toHaveBeenCalled();

      const buttons = alert.mock.calls[0]![2]!;
      await buttons.find((b) => b.text === 'Leave match')!.onPress!();
      await waitFor(() => expect(api.leave).toHaveBeenCalledWith('m1'));
      expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
      alert.mockRestore();
    });
  });

  it('hunters wait with no map while the runners hide', async () => {
    await renderAs('host', liveMatch('HIDING'));

    expect(screen.getByText('Hold your')).toBeOnTheScreen();
    expect(screen.getByText('Hunt starts in')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Match map')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Catch a runner' })).toBeNull();
  });

  it('runners see the map right away, with the countdown to the hunters', async () => {
    await renderAs('ana', liveMatch('HIDING'));

    expect(screen.getByLabelText('Match map')).toBeOnTheScreen();
    expect(screen.getByText('Runner')).toBeOnTheScreen();
    expect(screen.getByText('Hiding')).toBeOnTheScreen();
    expect(screen.getByText('Hunters in')).toBeOnTheScreen();
    expect(screen.getByLabelText('Countdown')).toHaveTextContent(/01:[23]\d/);
    expect(screen.queryByText('Hold your')).toBeNull();
  });

  it('lets hunters catch whoever they tagged, by their code', async () => {
    const catchRunner = jest.fn().mockResolvedValue({});
    await renderAs('host', liveMatch('ACTIVE'), { catchRunner });

    await fireEvent.press(
      screen.getByRole('button', { name: 'Catch a runner' }),
    );
    expect(
      await screen.findByLabelText('The 4 digits on their screen'),
    ).toBeOnTheScreen();
    await fireEvent.changeText(
      screen.getByLabelText('The 4 digits on their screen'),
      '0427',
    );
    const buttons = screen.getAllByRole('button', { name: 'Catch' });
    await fireEvent.press(buttons[buttons.length - 1]!);

    await waitFor(() => expect(catchRunner).toHaveBeenCalledWith('0427'));
    await waitFor(() =>
      expect(
        screen.queryByLabelText('The 4 digits on their screen'),
      ).toBeNull(),
    );
  });

  it('keeps the code dialog open after a wrong code, and says why', async () => {
    const catchRunner = jest
      .fn()
      .mockRejectedValue(
        new GameActionError('WRONG_CATCH_CODE', 'Wrong code', { triesLeft: 2 }),
      );
    await renderAs('host', liveMatch('ACTIVE'), { catchRunner });

    await fireEvent.press(
      screen.getByRole('button', { name: 'Catch a runner' }),
    );
    await fireEvent.changeText(
      screen.getByLabelText('The 4 digits on their screen'),
      '1111',
    );
    const buttons = screen.getAllByRole('button', { name: 'Catch' });
    await fireEvent.press(buttons[buttons.length - 1]!);

    expect(
      await screen.findByText("Wrong code. 2 tries left before you're out"),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('The 4 digits on their screen'),
    ).toBeOnTheScreen();
  });

  it('the keyboard stays open with the last digit, so the sheet stays put', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await renderAs('host', liveMatch('ACTIVE'));
    await fireEvent.press(
      screen.getByRole('button', { name: 'Catch a runner' }),
    );

    await fireEvent.changeText(
      screen.getByLabelText('The 4 digits on their screen'),
      '1234',
    );
    expect(dismiss).not.toHaveBeenCalled();
    dismiss.mockRestore();
  });

  it('runners show their code only once they have been tagged', async () => {
    await renderAs('ana', liveMatch('ACTIVE'), { myCatchCode: '0427' });
    expect(screen.queryByLabelText('Your catch code: 0 4 2 7')).toBeNull();

    await fireEvent.press(
      screen.getByRole('button', { name: "I've been tagged" }),
    );
    expect(screen.getByText('YOUR CODE')).toBeOnTheScreen();
    expect(
      screen.getByText('Show this number to the hunter'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Your catch code: 0 4 2 7')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Hide' }));
    expect(screen.queryByLabelText('Your catch code: 0 4 2 7')).toBeNull();
  });

  it('warns a player outside the area, with the time left to come back', async () => {
    await renderAs('ana', liveMatch('ACTIVE'), {
      outsideUntil: fromNow(42_000),
    });

    expect(screen.getByText('Back to the play area')).toBeOnTheScreen();
    expect(screen.getByText(/^00:4\d$/)).toBeOnTheScreen();
    expect(
      screen.getByText('Come back or you’re out. The other team can see you.'),
    ).toBeOnTheScreen();
  });

  it('tells everyone when someone is out, and why', async () => {
    await renderAs('ana', liveMatch('ACTIVE'), {
      lastElimination: {
        matchId: 'm1',
        userId: 'host',
        team: 'HUNTER',
        reason: 'LEFT_AREA',
        at: new Date().toISOString(),
      },
    });

    expect(screen.getByText('host is out')).toBeOnTheScreen();
    expect(screen.getByText('Left the play area')).toBeOnTheScreen();
  });

  it('tells runners right after a ping that they were seen', async () => {
    await renderAs('ana', liveMatch('ACTIVE'), {
      lastSpottedAt: new Date().toISOString(),
    });

    expect(screen.getByText('Ping sent')).toBeOnTheScreen();
    expect(
      screen.getByText('Hunters can see your position now'),
    ).toBeOnTheScreen();
  });

  it('says it is an area when pings show a zone', async () => {
    await renderAs(
      'ana',
      { ...liveMatch('ACTIVE'), pingRadiusMeters: 100 },
      { lastSpottedAt: new Date().toISOString() },
    );

    expect(screen.getByText('Hunters can see your area now')).toBeOnTheScreen();
  });

  it('tells hunters when a new ping arrives', async () => {
    await renderAs('host', liveMatch('ACTIVE'), {
      lastPing: {
        matchId: 'm1',
        at: new Date().toISOString(),
        runners: [],
        zoneRadiusMeters: 0,
        nextPingAt: null,
      },
    });

    expect(screen.getByText('New ping')).toBeOnTheScreen();
    expect(
      screen.getByText('Runners’ positions were updated'),
    ).toBeOnTheScreen();
  });

  describe('the map camera', () => {
    const { mapCamera } = jest.requireMock<{
      mapCamera: { animateCamera: jest.Mock; animateToRegion: jest.Mock };
    }>('react-native-maps');
    const myPosition = { lat: 41.39, lng: 2.17, accuracy: 5, at: Date.now() };

    beforeEach(() => {
      mapCamera.animateCamera.mockClear();
      mapCamera.animateToRegion.mockClear();
    });

    it('follows me, and shows the whole area on demand', async () => {
      await renderAs('ana', liveMatch('ACTIVE'), { myPosition });
      expect(mapCamera.animateCamera).toHaveBeenCalledWith(
        { center: { latitude: 41.39, longitude: 2.17 }, zoom: 17 },
        expect.anything(),
      );

      await fireEvent.press(
        screen.getByRole('button', { name: 'Show the whole play area' }),
      );
      expect(mapCamera.animateToRegion).toHaveBeenCalledWith(
        expect.objectContaining({ latitude: 41.387, longitude: 2.17 }),
        expect.any(Number),
      );
      expect(
        screen.getByRole('button', { name: 'Center on me' }),
      ).toBeOnTheScreen();
    });

    it('stops following when I drag the map, until I center it again', async () => {
      await renderAs('ana', liveMatch('ACTIVE'), { myPosition });
      await fireEvent(screen.getByLabelText('Match map'), 'panDrag');
      mapCamera.animateCamera.mockClear();

      await fireEvent.press(
        screen.getByRole('button', { name: 'Center on me' }),
      );
      expect(mapCamera.animateCamera).toHaveBeenCalledTimes(1);
      expect(mapCamera.animateCamera).toHaveBeenCalledWith(
        { center: { latitude: 41.39, longitude: 2.17 }, zoom: 17 },
        expect.anything(),
      );
      expect(
        screen.getByRole('button', { name: 'Show the whole play area' }),
      ).toBeOnTheScreen();
    });

    it('has no camera button while hiding, as there is no map', async () => {
      await renderAs('host', liveMatch('HIDING'));
      expect(
        screen.queryByRole('button', { name: /Center on me|whole/ }),
      ).toBeNull();
    });
  });

  it('warns when the connection drops', async () => {
    showMatch(liveMatch('ACTIVE'), 'ana');
    useRealtime.setState({ status: 'reconnecting' });
    await renderWithQueryClient(<PlayScreen />);

    expect(screen.getByText('Connection lost')).toBeOnTheScreen();
  });
});
