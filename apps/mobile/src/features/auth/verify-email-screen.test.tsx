import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { ApiError } from '@/lib/http/api-error';
import { authApi } from './auth.api';
import { useSession } from './session.store';
import { maskEmail, VerifyEmailScreen } from './verify-email-screen';

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: () => true,
};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('./auth.api');
const api = jest.mocked(authApi);

const EMAIL = 'jaume@mail.com';
const typeCode = (code: string) =>
  fireEvent.changeText(screen.getByLabelText('Verification code'), code);

describe('VerifyEmailScreen', () => {
  const verifyEmail = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    useSession.setState({ verifyEmail });
  });

  afterEach(() => jest.useRealTimers());

  it('masks the email', () => {
    expect(maskEmail('jaume@mail.com')).toBe('j•••@mail.com');
    expect(maskEmail('not-an-email')).toBe('not-an-email');
  });

  it('sends the code as soon as the 6th digit is typed, digits only', async () => {
    verifyEmail.mockResolvedValue(undefined);
    await render(<VerifyEmailScreen email={EMAIL} resendAfterSeconds={60} />);
    expect(screen.getByText('j•••@mail.com')).toBeOnTheScreen();

    await typeCode('48 21');
    expect(verifyEmail).not.toHaveBeenCalled();
    await typeCode('482193');

    expect(verifyEmail).toHaveBeenCalledWith({ email: EMAIL, code: '482193' });
  });

  it('asks for all the digits when Verify is pressed early', async () => {
    await render(<VerifyEmailScreen email={EMAIL} resendAfterSeconds={60} />);
    await typeCode('482');
    await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));

    expect(screen.getByText('Enter the 6 digits')).toBeOnTheScreen();
    expect(verifyEmail).not.toHaveBeenCalled();
  });

  it('a wrong code shows the error and clears the boxes', async () => {
    verifyEmail.mockRejectedValue(
      new ApiError(
        'WRONG_VERIFICATION_CODE',
        'Wrong code. 4 tries left.',
        400,
        {
          attemptsLeft: 4,
        },
      ),
    );
    await render(<VerifyEmailScreen email={EMAIL} resendAfterSeconds={60} />);
    await typeCode('111111');

    expect(
      await screen.findByText('Wrong code. 4 tries left.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Verification code').props.value).toBe('');
  });

  it('counts down, then offers to send a new code', async () => {
    jest.useFakeTimers();
    api.resendCode.mockResolvedValue({ email: EMAIL, resendAfterSeconds: 60 });
    await render(<VerifyEmailScreen email={EMAIL} resendAfterSeconds={42} />);
    expect(screen.getByText('0:42')).toBeOnTheScreen();

    await act(() => jest.advanceTimersByTime(42_000));
    await fireEvent.press(screen.getByRole('button', { name: 'Resend code' }));

    await waitFor(() =>
      expect(screen.getByText('We sent you a new code.')).toBeOnTheScreen(),
    );
    expect(api.resendCode).toHaveBeenCalledWith({ email: EMAIL });
    expect(screen.getByText('1:00')).toBeOnTheScreen();
  });

  it('goes back from the header', async () => {
    await render(<VerifyEmailScreen email={EMAIL} resendAfterSeconds={60} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});
