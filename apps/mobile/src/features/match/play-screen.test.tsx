import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Keyboard } from 'react-native';
import { useRealtime } from '@/features/realtime/realtime.store';
import { makeMatch, player } from '@/test-utils/fixtures';
import { renderWithQueryClient, showMatch } from '@/test-utils/stores';
import { PlayScreen } from './play-screen';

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

      expect(
        screen.getByText("host caught you: you're a hunter now!"),
      ).toBeOnTheScreen();
      expect(screen.getByText('Hunter')).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: 'Catch in 30 s' }),
      ).toBeDisabled();
    });

    it('everyone is told they join the hunters', async () => {
      await renderAs('bob', match, { lastCatch });

      expect(
        screen.getByText('host caught ana, who joins the hunters'),
      ).toBeOnTheScreen();
    });
  });

  it('only the host can end the match, from the HUD', async () => {
    await renderAs('host', liveMatch('ACTIVE'));
    expect(screen.getByRole('button', { name: 'End match' })).toBeOnTheScreen();

    await renderAs('ana', liveMatch('ACTIVE'));
    expect(screen.queryByRole('button', { name: 'End match' })).toBeNull();
  });

  it('hides the map from hunters during the hiding phase', async () => {
    await renderAs('host', liveMatch('HIDING'));

    expect(screen.getByText('The runners are hiding')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Catch' })).toBeNull();
    // Still above the cover: the countdown and the host's way out
    expect(screen.getByText('The hunt starts in')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'End match' })).toBeOnTheScreen();
  });

  it('shows runners the countdown to the hunt', async () => {
    await renderAs('ana', liveMatch('HIDING'));

    expect(screen.getByText('The hunt starts in')).toBeOnTheScreen();
    expect(screen.getByText('Runner')).toBeOnTheScreen();
    expect(screen.queryByText('The runners are hiding')).toBeNull();
  });

  it('lets hunters catch whoever they tagged, by their code', async () => {
    const catchRunner = jest.fn().mockResolvedValue({});
    await renderAs('host', liveMatch('ACTIVE'), { catchRunner });

    await fireEvent.press(screen.getByRole('button', { name: 'Catch' }));
    expect(await screen.findByText('Catch a runner')).toBeOnTheScreen();
    await fireEvent.changeText(
      screen.getByLabelText('The 4 digits on their screen'),
      '0427',
    );
    const buttons = screen.getAllByRole('button', { name: 'Catch' });
    await fireEvent.press(buttons[buttons.length - 1]!);

    await waitFor(() => expect(catchRunner).toHaveBeenCalledWith('0427'));
    await waitFor(() =>
      expect(screen.queryByText('Catch a runner')).toBeNull(),
    );
  });

  it('keeps the code dialog open after a wrong code, and says why', async () => {
    const catchRunner = jest
      .fn()
      .mockRejectedValue(
        new Error("Wrong code. 2 tries left before you're out"),
      );
    await renderAs('host', liveMatch('ACTIVE'), { catchRunner });

    await fireEvent.press(screen.getByRole('button', { name: 'Catch' }));
    await fireEvent.changeText(
      screen.getByLabelText('The 4 digits on their screen'),
      '1111',
    );
    const buttons = screen.getAllByRole('button', { name: 'Catch' });
    await fireEvent.press(buttons[buttons.length - 1]!);

    expect(
      await screen.findByText("Wrong code. 2 tries left before you're out"),
    ).toBeOnTheScreen();
    expect(screen.getByText('Catch a runner')).toBeOnTheScreen();
  });

  it('the keyboard stays open with the last digit, so the sheet stays put', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await renderAs('host', liveMatch('ACTIVE'));
    await fireEvent.press(screen.getByRole('button', { name: 'Catch' }));

    await fireEvent.changeText(
      screen.getByLabelText('The 4 digits on their screen'),
      '1234',
    );
    expect(dismiss).not.toHaveBeenCalled();
    dismiss.mockRestore();
  });

  it('runners show their code only once they have been tagged', async () => {
    await renderAs('ana', liveMatch('ACTIVE'), { myCatchCode: '0427' });
    expect(screen.queryByText('0427')).toBeNull();

    await fireEvent.press(
      screen.getByRole('button', { name: "I've been tagged" }),
    );
    expect(
      screen.getByText('Show this number to the hunter'),
    ).toBeOnTheScreen();
    expect(screen.getByText('0427')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Hide' }));
    expect(screen.queryByText('0427')).toBeNull();
  });

  it('warns a player outside the area, with the time left to come back', async () => {
    await renderAs('ana', liveMatch('ACTIVE'), {
      outsideUntil: fromNow(42_000),
    });

    expect(
      screen.getByText(
        /You're outside the play area. Come back within 00:4\d or you're out. Until then, the other team can see you./,
      ),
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

    expect(
      screen.getByText('host is out: left the play area'),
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
        { center: { latitude: 41.39, longitude: 2.17 } },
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
      expect(
        screen.getByRole('button', { name: 'Show the whole play area' }),
      ).toBeOnTheScreen();
    });

    it('has no camera button while the map is hidden', async () => {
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

    expect(
      screen.getByText('Connection lost. Reconnecting…'),
    ).toBeOnTheScreen();
  });
});
