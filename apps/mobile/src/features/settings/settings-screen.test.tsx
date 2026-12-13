import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { Linking } from 'react-native';
import { authApi } from '@/features/auth/auth.api';
import { useSession } from '@/features/auth/session.store';
import { i18n } from '@/i18n';
import { useLanguage } from '@/i18n/language.store';
import { signInAs } from '@/test-utils/stores';
import { SettingsScreen } from './settings-screen';

const mockPush = jest.fn();
const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
const mockLogOut = jest.fn().mockResolvedValue(undefined);

const mockBack = jest.fn();

jest.mock('@/features/auth/auth.api');
const updateMe = jest.mocked(authApi.updateMe);

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));
describe('SettingsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    signInAs('ana');
    useSession.setState({ logOut: mockLogOut });
  });

  afterEach(async () => {
    await act(() => i18n.changeLanguage('en'));
    useLanguage.setState({ language: 'en', chosen: false });
  });

  it('shows the profile and account details', async () => {
    await render(<SettingsScreen />);

    expect(screen.getAllByText('ana').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ana@mail.com').length).toBeGreaterThan(0);
    expect(screen.getByText('Hunter since November 2026')).toBeOnTheScreen();
  });

  it('logs out', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
    expect(mockLogOut).toHaveBeenCalledTimes(1);
  });

  it('opens the privacy policy on the website', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(
      screen.getByRole('link', { name: 'Privacy policy and terms' }),
    );
    expect(openURL).toHaveBeenCalledWith('https://manhunt.run/legal');
  });

  it('goes back from the header', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('switches the language, and tells the server for the emails', async () => {
    updateMe.mockImplementation(async ({ language }) => ({
      ...useSession.getState().user!,
      language,
    }));
    await render(<SettingsScreen />);
    expect(screen.getByText('English')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Language' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Español' }));

    expect(await screen.findByText('AJUSTES')).toBeOnTheScreen();
    expect(useLanguage.getState()).toMatchObject({
      language: 'es',
      chosen: true,
    });
    await waitFor(() =>
      expect(updateMe).toHaveBeenCalledWith({ language: 'es' }),
    );
    expect(useSession.getState().user?.language).toBe('es');
  });
});
