import { Injectable } from '@nestjs/common';
import {
  type AuthResponse,
  type LoginInput,
  type RegisterInput,
  type ResendCodeInput,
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
import { SessionStore } from './session.store.js';
import { VerificationCodeSender } from './verification-code.sender.js';
import {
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
  ) {}

  /** Creates the account and sends the code: no session until the email is verified. */
  async register(input: RegisterInput): Promise<VerificationPending> {
    const result = await this.users.create({
      username: input.username,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      termsVersion: TERMS_VERSION,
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
    const result = await this.codes.check(user.id, input.code);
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

  async logout(user: AuthUser): Promise<void> {
    await this.sessions.revoke(user);
    this.realtime.disconnectSession(user.sessionId);
  }

  /** A new code to the user's email, unless one went out under a minute ago. */
  private async sendCode(user: UserRow): Promise<VerificationPending> {
    const issued = await this.codes.issue(user.id);
    if (issued.sent) await this.sender.send(user.email, issued.code);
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
