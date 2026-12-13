import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { Linking } from 'react-native';
import { ApiError } from '@/lib/http/api-error';
import { RegisterForm } from './register-form';

const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);

const PASSWORD = 'correct-horse-battery';

async function fill(values: {
  username?: string;
  email?: string;
  password?: string;
}) {
  const fields: [string, string | undefined][] = [
    ['Username', values.username],
    ['Email', values.email],
    ['Password', values.password],
  ];
  for (const [label, value] of fields) {
    if (value !== undefined) {
      await fireEvent.changeText(screen.getByLabelText(label), value);
    }
  }
}

const termsCheckbox = () =>
  screen.getByRole('checkbox', {
    name: 'I agree to the privacy policy and terms',
  });
const submit = () =>
  fireEvent.press(screen.getByRole('button', { name: 'Create account' }));

describe('RegisterForm', () => {
  beforeEach(() => jest.clearAllMocks());

  it('validates every field with the shared schema', async () => {
    const onSubmit = jest.fn();
    await render(<RegisterForm onSubmit={onSubmit} />);

    await fill({
      username: 'a',
      email: 'not-an-email',
      password: '123',
    });
    await submit();

    expect(screen.getByText('At least 3 characters')).toBeOnTheScreen();
    expect(screen.getByText('Invalid email')).toBeOnTheScreen();
    expect(screen.getByText(/at least 8/i)).toBeOnTheScreen();
    expect(
      screen.getByText('You must accept the privacy policy and terms of use'),
    ).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits the API body', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    await render(<RegisterForm onSubmit={onSubmit} />);

    await fill({
      username: 'ana',
      email: ' Ana@Mail.com ',
      password: PASSWORD,
    });
    await fireEvent.press(termsCheckbox());
    expect(termsCheckbox()).toBeChecked();
    await submit();

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        username: 'ana',
        email: 'ana@mail.com',
        password: PASSWORD,
        acceptTerms: true,
        // The schema's default: the session store sends the app's own.
        language: 'en',
      }),
    );
  });

  it('shows a taken email under the email field', async () => {
    const message = 'An account with that email already exists';
    const onSubmit = jest
      .fn()
      .mockRejectedValue(new ApiError('EMAIL_TAKEN', message, 409));
    await render(<RegisterForm onSubmit={onSubmit} />);

    await fill({
      username: 'ana',
      email: 'ana@mail.com',
      password: PASSWORD,
    });
    await fireEvent.press(termsCheckbox());
    await submit();

    expect(await screen.findByText(message)).toBeOnTheScreen();
  });

  it('rates the password as it is typed, saying what to change', async () => {
    await render(<RegisterForm onSubmit={jest.fn()} />);
    expect(
      screen.getByText('Use a few words, or a mix that is hard to guess'),
    ).toBeOnTheScreen();

    await fill({ password: 'password123' });
    expect(
      screen.getByText(
        'Very weak · This one is too common. Pick something more unique.',
      ),
    ).toBeOnTheScreen();

    // Two bars aren't enough yet.
    await fill({ password: 'tiger-moon' });
    expect(
      screen.getByText(
        'Fair · Make it stronger: add a couple of unusual words.',
      ),
    ).toBeOnTheScreen();

    await fill({ password: 'purple-tiger-moon' });
    expect(screen.getByText("Strong · You're all set")).toBeOnTheScreen();
  });

  it('refuses a password that is too easy to guess', async () => {
    const onSubmit = jest.fn();
    await render(<RegisterForm onSubmit={onSubmit} />);
    await fill({
      username: 'ana',
      email: 'ana@mail.com',
      password: 'password',
    });
    await fireEvent.press(termsCheckbox());
    await submit();

    expect(
      screen.getByText(
        'Everyone uses this one. Pick something that is only yours.',
      ),
    ).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('links to the privacy policy', async () => {
    await render(<RegisterForm onSubmit={jest.fn()} />);
    await fireEvent.press(
      screen.getByRole('link', {
        name: 'Privacy policy and terms',
      }),
    );
    expect(openURL).toHaveBeenCalledWith('https://manhunt.run/legal');
    // Opening the policy doesn't accept it.
    expect(termsCheckbox()).not.toBeChecked();
  });

  it('tapping the sentence also ticks the box', async () => {
    await render(<RegisterForm onSubmit={jest.fn()} />);
    await fireEvent.press(screen.getByText(/I agree to the/));
    expect(termsCheckbox()).toBeChecked();
    expect(openURL).not.toHaveBeenCalled();
  });
});
