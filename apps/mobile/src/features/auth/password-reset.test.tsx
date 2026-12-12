import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ApiError } from '@/lib/http/api-error';
import { authApi } from './auth.api';
import { ForgotPasswordScreen } from './forgot-password-screen';
import { NewPasswordScreen } from './new-password-screen';
import { VerifyEmailScreen } from './verify-email-screen';

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: () => true,
};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('./auth.api');
const api = jest.mocked(authApi);

const EMAIL = 'ana@mail.com';
const STRONG = 'purple-tiger-moon';

beforeEach(() => jest.clearAllMocks());

describe('ForgotPasswordScreen', () => {
  it('sends the code and goes to the code screen, for a reset', async () => {
    api.forgotPassword.mockResolvedValue({
      email: EMAIL,
      resendAfterSeconds: 60,
    });
    await render(<ForgotPasswordScreen initialEmail=" Ana@Mail.com " />);

    await fireEvent.press(screen.getByRole('button', { name: 'Send code' }));

    await waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith({
        pathname: '/verify-email',
        params: { email: EMAIL, resendAfter: '60', purpose: 'reset' },
      }),
    );
    expect(api.forgotPassword).toHaveBeenCalledWith({ email: EMAIL });
  });

  it('checks the email first', async () => {
    await render(<ForgotPasswordScreen />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'nope');
    await fireEvent.press(screen.getByRole('button', { name: 'Send code' }));

    expect(screen.getByText('Invalid email')).toBeOnTheScreen();
    expect(api.forgotPassword).not.toHaveBeenCalled();
  });
});

describe('VerifyEmailScreen for a reset', () => {
  it('the right code leads to the new password, in place of the code screen', async () => {
    api.verifyResetCode.mockResolvedValue({ resetToken: 'tok' });
    await render(
      <VerifyEmailScreen
        email={EMAIL}
        resendAfterSeconds={0}
        purpose="reset"
      />,
    );

    await fireEvent.changeText(
      screen.getByLabelText('Verification code'),
      '482193',
    );

    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: '/new-password',
        params: { email: EMAIL, resetToken: 'tok' },
      }),
    );
    expect(api.verifyResetCode).toHaveBeenCalledWith({
      email: EMAIL,
      code: '482193',
    });
  });

  it('resending asks for a new reset code', async () => {
    api.forgotPassword.mockResolvedValue({
      email: EMAIL,
      resendAfterSeconds: 60,
    });
    await render(
      <VerifyEmailScreen
        email={EMAIL}
        resendAfterSeconds={0}
        purpose="reset"
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Resend code' }));

    await waitFor(() =>
      expect(api.forgotPassword).toHaveBeenCalledWith({ email: EMAIL }),
    );
    expect(api.resendCode).not.toHaveBeenCalled();
  });
});

describe('NewPasswordScreen', () => {
  const fill = async (password: string, confirm: string) => {
    await fireEvent.changeText(screen.getByLabelText('New password'), password);
    await fireEvent.changeText(
      screen.getByLabelText('Confirm password'),
      confirm,
    );
    await fireEvent.press(
      screen.getByRole('button', { name: 'Save password' }),
    );
  };

  it('saves it and goes back to login to log in again', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    api.resetPassword.mockResolvedValue(undefined);
    await render(<NewPasswordScreen email={EMAIL} resetToken="tok" />);

    await fill(STRONG, STRONG);

    await waitFor(() =>
      expect(mockRouter.dismissTo).toHaveBeenCalledWith('/login'),
    );
    expect(api.resetPassword).toHaveBeenCalledWith({
      resetToken: 'tok',
      password: STRONG,
    });
    expect(Alert.alert).toHaveBeenCalledWith(
      'Password updated',
      expect.any(String),
    );
  });

  it('needs both passwords to match, and a strong one', async () => {
    await render(<NewPasswordScreen email={EMAIL} resetToken="tok" />);

    await fill(STRONG, 'purple-tiger-mon');
    expect(screen.getByText("The passwords don't match")).toBeOnTheScreen();

    await fill('password123', 'password123');
    expect(
      screen.getByText('This one is too common. Pick something more unique.'),
    ).toBeOnTheScreen();
    expect(api.resetPassword).not.toHaveBeenCalled();
  });

  it('an expired reset offers to start again', async () => {
    api.resetPassword.mockRejectedValue(
      new ApiError(
        'RESET_TOKEN_EXPIRED',
        'This reset has expired. Ask for a new code.',
        400,
      ),
    );
    await render(<NewPasswordScreen email={EMAIL} resetToken="old" />);
    await fill(STRONG, STRONG);

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Ask for a new code' }),
    );
    expect(mockRouter.replace).toHaveBeenCalledWith('/forgot-password');
  });
});
