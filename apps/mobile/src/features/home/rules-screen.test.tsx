import { fireEvent, render, screen } from '@testing-library/react-native';
import { RulesScreen } from './rules-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));

describe('RulesScreen', () => {
  it('explains every step of a match, the area and fair play', async () => {
    await render(<RulesScreen />);

    for (const title of [
      'Hide',
      'Ping',
      'Catch',
      'Win',
      'Stay inside the radius',
      'Play safe',
    ]) {
      expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    }
    expect(screen.getByText('04')).toBeOnTheScreen();
    expect(screen.getByText(/They join the hunters/)).toBeOnTheScreen();
  });

  it('goes back from the header', async () => {
    await render(<RulesScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
