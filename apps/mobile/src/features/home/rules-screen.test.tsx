import { render, screen } from '@testing-library/react-native';
import { RulesScreen } from './rules-screen';

describe('RulesScreen', () => {
  it('explains every step of a match', async () => {
    await render(<RulesScreen />);

    for (const step of ['1. Hide', '2. Ping', '3. Catch', '4. Win']) {
      expect(screen.getByRole('header', { name: step })).toBeOnTheScreen();
    }
    expect(
      screen.getByText(/Caught runners join the hunters/),
    ).toBeOnTheScreen();
  });
});
