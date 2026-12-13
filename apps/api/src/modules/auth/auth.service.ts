import { Injectable } from '@nestjs/common';
import {
  type AuthResponse,
  checkPassword,
  type ForgotPasswordInput,
  PASSWORD_MIN_SCORE,
  type ResetCodeVerified,
  type ResetPasswordInput,
  type VerifyResetCodeInput,
  weakPasswordMessage,
  type LoginInput,
  type RegisterInput,
  type ResendCodeInput,
  type UpdateMeInput,
  TERMS_VERSION,
  type UserDto,
  type VerificationPending,
  type VerifyEmailInput,
} from '@manhunt/types';
import type { UserRow } from '../../infrastructure/database/schema.js';
import { RealtimePublisher } from '../realtime/realtime.publisher.js';
import { toUserDto } from '../users/user.mapper.js';
import { UsersRepository } from '../users/users.repository.js';
import { AuthErrors } from './auth.errors.js';
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.js';
import type { AuthUser } from './auth.types.js';
import { ResetTokenStore } from './reset-token.store.js';
import { SessionStore } from './session.store.js';
import { VerificationCodeSender } from './verification-code.sender.js';
import {
  type CodePurpose,
  RESEND_COOLDOWN_SECONDS,
  VerificationCodeStore,
} from './verification-code.store.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: SessionStore,
    private readonly realtime: RealtimePublisher,
    private readonly codes: VerificationCodeStore,
    private readonly sender: VerificationCodeSender,
    private readonly resetTokens: ResetTokenStore,
  ) {}

  /** Creates the account and sends the code: no session until the email is verified. */
  async register(input: RegisterInput): Promise<VerificationPending> {
    const result = await this.users.create({
      username: input.username,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      termsVersion: TERMS_VERSION,
      language: input.language,
    });
    if (!result.ok) {
      throw result.conflict === 'email'
        ? AuthErrors.emailTaken()
        : AuthErrors.usernameTaken();
    }
    return this.sendCode(result.user);
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const user = await this.users.findByIdentifier(input.identifier);
    const valid = await verifyPassword(
      input.password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    if (!user || !valid) throw AuthErrors.invalidCredentials();
    // Only said after the right password, so it doesn't reveal accounts.
    if (!user.emailVerifiedAt) {
      throw AuthErrors.emailNotVerified(await this.sendCode(user));
    }
    return this.startSession(user);
  }

  /** The right code verifies the email and starts the session. */
  async verifyEmail(input: VerifyEmailInput): Promise<AuthResponse> {
    const user = await this.users.findByIdentifier(input.email);
    // No account, or already verified: there's no code to match.
    if (!user || user.emailVerifiedAt) {
      throw AuthErrors.verificationCodeExpired();
    }
    const result = await this.codes.check(user.id, input.code, 'verify');
    if (!result.ok) {
      throw result.reason === 'wrong'
        ? AuthErrors.wrongVerificationCode(result)
        : AuthErrors.verificationCodeExpired();
    }
    const verified = await this.users.markEmailVerified(user.id);
    return this.startSession(verified ?? user);
  }

  /**
   * Sends a new code. Answers the same whether or not the account exists (or
   * is already verified), so it can't be used to find out.
   */
  async resendCode(input: ResendCodeInput): Promise<VerificationPending> {
    const user = await this.users.findByIdentifier(input.email);
    if (!user || user.emailVerifiedAt) {
      return {
        email: input.email,
        resendAfterSeconds: RESEND_COOLDOWN_SECONDS,
      };
    }
    return this.sendCode(user);
  }

  async me(userId: string): Promise<UserDto> {
    const user = await this.users.findById(userId);
    if (!user) throw AuthErrors.unauthorized('This user no longer exists');
    return toUserDto(user);
  }

  /** The app tells which language it's in, for the emails. */
  async updateMe(userId: string, input: UpdateMeInput): Promise<UserDto> {
    const user = await this.users.setLanguage(userId, input.language);
    if (!user) throw AuthErrors.unauthorized('This user no longer exists');
    return toUserDto(user);
  }

  async logout(user: AuthUser): Promise<void> {
    await this.sessions.revoke(user);
    this.realtime.disconnectSession(user.sessionId);
  }

  /**
   * Sends a code to reset the password. Answers the same whether or not the
   * account exists, so it can't be used to find out.
   */
  async forgotPassword(
    input: ForgotPasswordInput,
  ): Promise<VerificationPending> {
    const user = await this.users.findByIdentifier(input.email);
    if (!user) {
      return {
        email: input.email,
        resendAfterSeconds: RESEND_COOLDOWN_SECONDS,
      };
    }
    return this.sendCode(user, 'reset');
  }

  /** The right reset code gives a one-time token to set the new password. */
  async verifyResetCode(
    input: VerifyResetCodeInput,
  ): Promise<ResetCodeVerified> {
    const user = await this.users.findByIdentifier(input.email);
    if (!user) throw AuthErrors.verificationCodeExpired();
    const result = await this.codes.check(user.id, input.code, 'reset');
    if (!result.ok) {
      throw result.reason === 'wrong'
        ? AuthErrors.wrongVerificationCode(result)
        : AuthErrors.verificationCodeExpired();
    }
    return { resetToken: await this.resetTokens.create(user.id) };
  }

  /**
   * Sets the new password and logs out the device that was logged in, if any:
   * whoever knew the old password is out. The user then logs in again.
   */
  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const userId = await this.resetTokens.peek(input.resetToken);
    const user = userId ? await this.users.findById(userId) : undefined;
    if (!user) throw AuthErrors.resetTokenExpired();

    // Checked before using up the token, so a weak password can be retried.
    const check = checkPassword(input.password, [user.username, user.email]);
    if (check.score < PASSWORD_MIN_SCORE) {
      throw AuthErrors.weakPassword(weakPasswordMessage(check));
    }
    // Used once, even if two requests race.
    if ((await this.resetTokens.consume(input.resetToken)) !== user.id) {
      throw AuthErrors.resetTokenExpired();
    }

    await this.users.setPassword(user.id, await hashPassword(input.password));
    const sessionId = await this.sessions.revokeAllFor(user.id);
    if (sessionId) this.realtime.disconnectSession(sessionId);
  }

  /** A new code to the user's email, unless one went out under a minute ago. */
  private async sendCode(
    user: UserRow,
    purpose: CodePurpose = 'verify',
  ): Promise<VerificationPending> {
    const issued = await this.codes.issue(user.id, purpose);
    if (issued.sent) {
      await this.sender.send(user.email, issued.code, purpose, user.language);
    }
    return { email: user.email, resendAfterSeconds: issued.resendAfterSeconds };
  }

  private async startSession(user: UserRow): Promise<AuthResponse> {
    const { token, replacedSessionId } = await this.sessions.create({
      userId: user.id,
      username: user.username,
    });
    if (replacedSessionId) this.realtime.disconnectSession(replacedSessionId);
    return { accessToken: token, user: toUserDto(user) };
  }
}
