import { Injectable, Logger } from '@nestjs/common';
import type { Language } from '@manhunt/types';
import type { CodePurpose } from './verification-code.store.js';
import { verificationEmail } from './verification-email.js';

/**
 * Delivers a code by email (to verify the email, or to reset the password).
 * ResendCodeSender emails it; without a Resend key, ConsoleCodeSender logs it.
 * Tests swap it to read the codes. Throws when the email couldn't be sent.
 */
export abstract class VerificationCodeSender {
  abstract send(
    email: string,
    code: string,
    purpose: CodePurpose,
    /** The user's: the email is written in it. */
    language: Language,
  ): Promise<void>;
}

/**
 * Development without a Resend key: the code goes to the server's log, for
 * whoever runs it to read. Never to the client: the code proves the user owns
 * the email.
 */
@Injectable()
export class ConsoleCodeSender extends VerificationCodeSender {
  private readonly logger = new Logger('EmailVerification');

  send(
    email: string,
    code: string,
    purpose: CodePurpose,
    language: Language,
  ): Promise<void> {
    const { subject } = verificationEmail(code, purpose, language);
    this.logger.log(`[${language}] ${subject} -> ${email}: ${code}`);
    return Promise.resolve();
  }
}
