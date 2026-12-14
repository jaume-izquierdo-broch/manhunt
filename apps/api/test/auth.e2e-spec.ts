import type { ClientSocket } from './support/socket.js';
import {
  PASSWORD,
  registration,
  uniqueName,
  useTestApp,
} from './support/test-app.js';

/** Resolves when the server closes the socket. */
const serverDisconnect = (socket: ClientSocket) =>
  new Promise<string>((resolve) => socket.once('disconnect', resolve));

describe('auth', () => {
  const t = useTestApp();

  /** Signs a user up (no session yet) and returns what the API answered. */
  async function signUp(username: string) {
    const res = await t
      .anonymous()
      .post('/auth/register', registration(username))
      .expect(201);
    return { email: `${username}@test.manhunt`.toLowerCase(), body: res.body };
  }

  const verify = (email: string, code: string | undefined) =>
    t.anonymous().post('/auth/verify-email', { email, code });

  /** A 6-digit code that isn't the one that was sent. */
  const otherCode = (code: string) =>
    String((Number(code) + 1) % 1_000_000).padStart(6, '0');

  it('register sends a code and gives no session until the email is verified', async () => {
    const username = uniqueName('ana');
    const { email, body } = await signUp(username);
    // No token: only where the code went.
    expect(body).toEqual({ email, resendAfterSeconds: 60 });
    const code = t.codes.lastCode(email);
    expect(code).toMatch(/^\d{6}$/);

    const res = await verify(email, code).expect(200);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      username,
      email,
      language: 'en',
      createdAt: expect.any(String),
    });

    const me = await t
      .anonymous()
      .get('/auth/me')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .expect(200);
    expect(me.body).toEqual(res.body.user);
  });

  describe('language', () => {
    it('the code goes out in the language the app was in when signing up', async () => {
      const username = uniqueName('lea');
      const email = `${username}@test.manhunt`.toLowerCase();
      await t
        .anonymous()
        .post('/auth/register', { ...registration(username), language: 'fr' })
        .expect(201);
      expect(t.codes.sent.at(-1)).toMatchObject({ email, language: 'fr' });

      const res = await verify(email, t.codes.lastCode(email)).expect(200);
      expect(res.body.user.language).toBe('fr');
    });

    it('changing it in the app changes the emails too', async () => {
      const player = await t.register('max');
      const res = await player.api
        .patch('/auth/me', { language: 'de' })
        .expect(200);
      expect(res.body.language).toBe('de');

      await t
        .anonymous()
        .post('/auth/forgot-password', { email: player.user.email })
        .expect(200);
      expect(t.codes.sent.at(-1)).toMatchObject({
        email: player.user.email,
        purpose: 'reset',
        language: 'de',
      });
    });

    it('only takes the languages the app comes in', async () => {
      const player = await t.register('zed');
      const res = await player.api
        .patch('/auth/me', { language: 'xx' })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });
  });

  it('normalizes the email (whitespace and case)', async () => {
    const username = uniqueName('eva');
    const res = await t
      .anonymous()
      .post('/auth/register', {
        ...registration(username),
        email: `  ${username.toUpperCase()}@Test.Manhunt `,
      })
      .expect(201);
    expect(res.body.email).toBe(`${username}@test.manhunt`);
  });

  it('logs in with the username or the email, case-insensitively', async () => {
    const username = uniqueName('Leo');
    const { email } = await signUp(username);
    await verify(email, t.codes.lastCode(email)).expect(200);

    for (const identifier of [
      username,
      username.toLowerCase(),
      email.toUpperCase(),
    ]) {
      await t
        .anonymous()
        .post('/auth/login', { identifier, password: PASSWORD })
        .expect(200);
    }
  });

  describe('email verification', () => {
    it('a wrong code says how many tries are left, and the right one still works', async () => {
      const { email } = await signUp(uniqueName('typo'));
      const code = t.codes.lastCode(email)!;

      const wrong = await verify(email, otherCode(code)).expect(400);
      expect(wrong.body.code).toBe('WRONG_VERIFICATION_CODE');
      expect(wrong.body.details).toEqual({ attemptsLeft: 4 });

      await verify(email, code).expect(200);
      // Used up: it doesn't work twice.
      const again = await verify(email, code).expect(400);
      expect(again.body.code).toBe('VERIFICATION_CODE_EXPIRED');
    });

    it('after 5 wrong tries the code stops working, even the right one', async () => {
      const { email } = await signUp(uniqueName('guess'));
      const code = t.codes.lastCode(email)!;
      for (let left = 4; left >= 1; left--) {
        const res = await verify(email, otherCode(code)).expect(400);
        expect(res.body.details).toEqual({ attemptsLeft: left });
      }
      const last = await verify(email, otherCode(code)).expect(400);
      expect(last.body.code).toBe('VERIFICATION_CODE_EXPIRED');
      const right = await verify(email, code).expect(400);
      expect(right.body.code).toBe('VERIFICATION_CODE_EXPIRED');
    });

    it('logging in before verifying is refused with a new code, only after the right password', async () => {
      const username = uniqueName('early');
      const { email } = await signUp(username);
      // A code just went out at sign-up: no new one within the minute.
      const res = await t
        .anonymous()
        .post('/auth/login', { identifier: username, password: PASSWORD })
        .expect(403);
      expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
      expect(res.body.details).toEqual({
        email,
        resendAfterSeconds: expect.any(Number),
      });
      expect(t.codes.count(email)).toBe(1);

      const wrongPassword = await t
        .anonymous()
        .post('/auth/login', { identifier: username, password: 'nope-nope' })
        .expect(401);
      expect(wrongPassword.body.code).toBe('INVALID_CREDENTIALS');
    });

    it('resending waits a minute between codes, and a new code replaces the old one', async () => {
      const { email } = await signUp(uniqueName('again'));
      const first = t.codes.lastCode(email)!;

      const soon = await t
        .anonymous()
        .post('/auth/resend-code', { email })
        .expect(200);
      expect(soon.body.resendAfterSeconds).toBeGreaterThan(0);
      expect(t.codes.count(email)).toBe(1);

      // As if the minute had passed.
      const user = await t.query('select id from users where email = $1', [
        email,
      ]);
      await t.redis.del(`mh:verify:${user.rows[0].id}:cooldown`);
      await t.anonymous().post('/auth/resend-code', { email }).expect(200);
      const second = t.codes.lastCode(email)!;
      expect(t.codes.count(email)).toBe(2);

      if (second !== first) {
        const old = await verify(email, first).expect(400);
        expect(old.body.code).toBe('WRONG_VERIFICATION_CODE');
      }
      await verify(email, second).expect(200);
    });

    it('resending answers the same for unknown emails, and sends nothing', async () => {
      const email = `${uniqueName('ghost')}@test.manhunt`;
      const res = await t
        .anonymous()
        .post('/auth/resend-code', { email })
        .expect(200);
      expect(res.body).toEqual({ email, resendAfterSeconds: 60 });
      expect(t.codes.count(email)).toBe(0);
    });

    it('if the email fails, signing up still works and a new code can be asked for at once', async () => {
      t.codes.failNext();
      const { email, body } = await signUp(uniqueName('unlucky'));
      // The account is there; no waiting for a code that never came.
      expect(body).toEqual({ email, resendAfterSeconds: 0 });
      expect(t.codes.count(email)).toBe(0);

      await t.anonymous().post('/auth/resend-code', { email }).expect(200);
      expect(t.codes.count(email)).toBe(1);
      await verify(email, t.codes.lastCode(email)).expect(200);
    });

    it('validates the code: 6 digits', async () => {
      const res = await verify('a@test.manhunt', '12a4').expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('password reset', () => {
    const NEW_PASSWORD = 'purple-tiger-moon';

    const forgot = (email: string) =>
      t.anonymous().post('/auth/forgot-password', { email }).expect(200);

    /** Asks for a code and types it: returns the reset token. */
    async function resetToken(email: string): Promise<string> {
      await forgot(email);
      const res = await t
        .anonymous()
        .post('/auth/verify-reset-code', {
          email,
          code: t.codes.lastCode(email, 'reset'),
        })
        .expect(200);
      return res.body.resetToken as string;
    }

    const login = (identifier: string, password: string) =>
      t.anonymous().post('/auth/login', { identifier, password });

    it('code, then new password: the old one stops working and the session ends', async () => {
      const player = await t.register('forgetful');
      const { email, username } = player.user;
      const socket = await player.connect();
      const closed = serverDisconnect(socket);

      const sent = await forgot(email);
      expect(sent.body).toEqual({ email, resendAfterSeconds: 60 });
      expect(t.codes.count(email, 'reset')).toBe(1);

      const res = await t
        .anonymous()
        .post('/auth/verify-reset-code', {
          email,
          code: t.codes.lastCode(email, 'reset'),
        })
        .expect(200);
      const token = res.body.resetToken as string;
      await t
        .anonymous()
        .post('/auth/reset-password', {
          resetToken: token,
          password: NEW_PASSWORD,
        })
        .expect(204);

      await expect(closed).resolves.toBe('io server disconnect');
      await t
        .anonymous()
        .get('/auth/me')
        .set('Authorization', `Bearer ${player.accessToken}`)
        .expect(401);
      await login(username, PASSWORD).expect(401);
      await login(username, NEW_PASSWORD).expect(200);

      // The token works once.
      const again = await t
        .anonymous()
        .post('/auth/reset-password', {
          resetToken: token,
          password: NEW_PASSWORD,
        })
        .expect(400);
      expect(again.body.code).toBe('RESET_TOKEN_EXPIRED');
    });

    it('answers the same for unknown emails, and sends nothing', async () => {
      const email = `${uniqueName('nobody')}@test.manhunt`;
      const res = await forgot(email);
      expect(res.body).toEqual({ email, resendAfterSeconds: 60 });
      expect(t.codes.count(email, 'reset')).toBe(0);
    });

    it('if the email fails, answers the same and a new code can be asked for at once', async () => {
      const player = await t.register('stranded');
      const { email, id } = player.user;

      t.codes.failNext();
      const res = await forgot(email);
      // Emailed behind the answer, so it can't tell whether the account exists.
      expect(res.body).toEqual({ email, resendAfterSeconds: 60 });
      await vi.waitFor(async () =>
        expect(await t.redis.exists(`mh:reset:${id}:cooldown`)).toBe(0),
      );
      expect(t.codes.count(email, 'reset')).toBe(0);

      await forgot(email);
      expect(t.codes.count(email, 'reset')).toBe(1);
    });

    it('a sign-up code does not work as a reset code', async () => {
      const { email } = await signUp(uniqueName('mixup'));
      await forgot(email);
      const res = await t
        .anonymous()
        .post('/auth/verify-reset-code', {
          email,
          code: otherCode(t.codes.lastCode(email, 'reset')!),
        })
        .expect(400);
      expect(res.body.code).toBe('WRONG_VERIFICATION_CODE');
      expect(t.codes.lastCode(email, 'verify')).toBeDefined();
    });

    it('resetting verifies the email: an account that never verified can log in', async () => {
      const username = uniqueName('lateverify');
      const { email } = await signUp(username);
      const token = await resetToken(email);
      await t
        .anonymous()
        .post('/auth/reset-password', {
          resetToken: token,
          password: NEW_PASSWORD,
        })
        .expect(204);
      await login(username, NEW_PASSWORD).expect(200);
    });

    it('refuses a weak new password, counting the username, and the token can be retried', async () => {
      const player = await t.register('weaknew');
      const token = await resetToken(player.user.email);
      const res = await t
        .anonymous()
        .post('/auth/reset-password', {
          resetToken: token,
          password: `${player.user.username}1`,
        })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(res.body.details).toEqual([
        expect.objectContaining({ path: 'password' }),
      ]);
      await login(player.user.username, PASSWORD).expect(200);

      await t
        .anonymous()
        .post('/auth/reset-password', {
          resetToken: token,
          password: NEW_PASSWORD,
        })
        .expect(204);
    });

    it('a made-up token is refused', async () => {
      const res = await t
        .anonymous()
        .post('/auth/reset-password', {
          resetToken: 'not-a-token',
          password: NEW_PASSWORD,
        })
        .expect(400);
      expect(res.body.code).toBe('RESET_TOKEN_EXPIRED');
    });
  });

  it('rejects a taken username or email with its own error code', async () => {
    const username = uniqueName('Bea');
    await t
      .anonymous()
      .post('/auth/register', registration(username))
      .expect(201);

    const sameName = await t
      .anonymous()
      .post('/auth/register', {
        ...registration(username.toUpperCase()),
        email: `${uniqueName('other')}@test.manhunt`,
      })
      .expect(409);
    expect(sameName.body.code).toBe('USERNAME_TAKEN');

    const sameEmail = await t
      .anonymous()
      .post('/auth/register', {
        ...registration(uniqueName('another')),
        email: `${username}@test.manhunt`,
      })
      .expect(409);
    expect(sameEmail.body.code).toBe('EMAIL_TAKEN');
  });

  it('refuses to register without accepting the privacy policy', async () => {
    const res = await t
      .anonymous()
      .post('/auth/register', {
        ...registration(uniqueName('noterms')),
        acceptTerms: false,
      })
      .expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'acceptTerms' }),
      ]),
    );
  });

  it('rejects wrong credentials without saying which part is wrong', async () => {
    const res = await t
      .anonymous()
      .post('/auth/login', {
        identifier: uniqueName('nobody'),
        password: PASSWORD,
      })
      .expect(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('validates the body with the shared schemas', async () => {
    const res = await t
      .anonymous()
      .post('/auth/register', {
        username: 'a',
        email: 'not-an-email',
        password: '1',
        acceptTerms: true,
      })
      .expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    const paths = (res.body.details as { path: string }[]).map((d) => d.path);
    expect(paths).toEqual(
      expect.arrayContaining(['username', 'email', 'password']),
    );
  });

  it.each(['password123', 'tiger-moon'])(
    'refuses a password that is too easy to guess (%s)',
    async (password) => {
      const res = await t
        .anonymous()
        .post('/auth/register', {
          username: 'weakling',
          email: 'weakling@mail.com',
          password,
          acceptTerms: true,
        })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(res.body.details).toEqual([
        expect.objectContaining({ path: 'password' }),
      ]);
    },
  );

  it('protected routes require a token', async () => {
    const res = await t.anonymous().get('/matches/current').expect(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('the WebSocket rejects connections without a valid token', async () => {
    await expect(t.connect('fake-token')).rejects.toThrow('UNAUTHORIZED');
  });

  describe('sessions', () => {
    /** The same user logs in again, as if from another device. */
    async function loginAgain(username: string): Promise<string> {
      const res = await t
        .anonymous()
        .post('/auth/login', { identifier: username, password: PASSWORD })
        .expect(200);
      return res.body.accessToken as string;
    }

    const me = (token: string) =>
      t.anonymous().get('/auth/me').set('Authorization', `Bearer ${token}`);

    it('logout revokes the token and closes its sockets', async () => {
      const player = await t.register('out');
      const socket = await player.connect();
      const closed = serverDisconnect(socket);

      await player.api.post('/auth/logout').expect(204);

      await expect(closed).resolves.toBe('io server disconnect');
      const revoked = await me(player.accessToken).expect(401);
      expect(revoked.body.code).toBe('UNAUTHORIZED');
      await expect(t.connect(player.accessToken)).rejects.toThrow(
        'UNAUTHORIZED',
      );
    });

    it('one device at a time: logging in elsewhere ends the old session', async () => {
      const phone = await t.register('dev');
      const phoneSocket = await phone.connect();
      const closed = serverDisconnect(phoneSocket);

      const tabletToken = await loginAgain(phone.user.username);

      // The phone is kicked out of any match and its token stops working.
      await expect(closed).resolves.toBe('io server disconnect');
      await me(phone.accessToken).expect(401);
      // The tablet works normally.
      await me(tabletToken).expect(200);
      const tabletSocket = await t.connect(tabletToken);
      expect(tabletSocket.connected).toBe(true);
    });

    it('does not touch other users', async () => {
      const [a, b] = await Promise.all([t.register('a'), t.register('b')]);
      await loginAgain(a.user.username);
      await a.api.post('/auth/logout').expect(401);
      await me(b.accessToken).expect(200);
    });

    it('logout needs a valid session', async () => {
      await t.anonymous().post('/auth/logout').expect(401);
    });
  });
});
