import { ApiError } from '@/lib/http/api-error';
import { GameActionError } from '@/features/realtime/socket';
import { i18n } from './index';
import { errorMessage, validationMessage } from './messages';

describe('errorMessage', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('words an error from its code, not from the server’s English', () => {
    const error = new ApiError('LOBBY_FULL', 'The lobby is full', 409);
    expect(errorMessage(error)).toBe('The lobby is full');
  });

  it('counts with the details: one try, or several', () => {
    const wrong = (triesLeft: number) =>
      new GameActionError('WRONG_CATCH_CODE', 'Wrong code', { triesLeft });
    expect(errorMessage(wrong(1))).toBe(
      "Wrong code. 1 try left before you're out",
    );
    expect(errorMessage(wrong(3))).toBe(
      "Wrong code. 3 tries left before you're out",
    );
  });

  it('lists who is not ready to start', () => {
    const error = new ApiError('PLAYERS_NOT_READY', 'x', 409, {
      players: [
        { username: 'ana', reason: 'far', distanceMeters: 120 },
        { username: 'bob', reason: 'noLocation', distanceMeters: null },
      ],
    });
    expect(errorMessage(error)).toBe(
      'Not everyone is next to the host: ana is 120 m away; bob has no location',
    );
  });

  it('falls back to a general message for codes it does not know', () => {
    expect(errorMessage(new ApiError('HTTP_418', 'teapot', 418))).toBe(
      'Something went wrong. Try again.',
    );
    expect(errorMessage(new Error('boom'))).toBe(
      'Something went wrong. Try again.',
    );
  });

  it('speaks the app’s language', async () => {
    await i18n.changeLanguage('es');
    expect(errorMessage(new ApiError('LOBBY_FULL', 'x', 409))).not.toBe(
      'The lobby is full',
    );
  });
});

describe('validationMessage', () => {
  it('words a schema key with the limit that was broken', () => {
    expect(validationMessage({ message: 'tooShort', minimum: 3 })).toBe(
      'At least 3 characters',
    );
  });

  it('takes the password feedback by its full key', () => {
    expect(validationMessage({ message: 'password.warnings.common' })).toBe(
      'This one is too common. Pick something more unique.',
    );
  });

  it('says "not valid" for a key it does not know', () => {
    expect(validationMessage({ message: 'Required' })).toBe('Not valid');
  });
});
