import { Injectable, Logger } from '@nestjs/common';
import type { CodePurpose } from './verification-code.store.js';

/**
 * Delivers a code by email (to verify the email, or to reset the password). Swap the provider for a real email
 * service; tests swap it to read the codes.
 */
export abstract class VerificationCodeSender {
  abstract send(
    email: string,
    code: string,
    purpose: CodePurpose,
  ): Promise<void>;
}

/**
 * For now the code only goes to the server's log, for whoever runs it to read.
 * Never to the client: the code proves the user owns the email.
 */
@Injectable()
export class ConsoleCodeSender extends VerificationCodeSender {
  private readonly logger = new Logger('EmailVerification');

  send(email: string, code: string, purpose: CodePurpose): Promise<void> {
    const what =
      purpose === 'reset' ? 'Password reset code' : 'Verification code';
    this.logger.log(`${what} for ${email}: ${code}`);
    return Promise.resolve();
  }
}
