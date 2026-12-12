import { Injectable, Logger } from '@nestjs/common';

/**
 * Delivers an email verification code. Swap the provider for a real email
 * service; tests swap it to read the codes.
 */
export abstract class VerificationCodeSender {
  abstract send(email: string, code: string): Promise<void>;
}

/**
 * For now the code only goes to the server's log, for whoever runs it to read.
 * Never to the client: the code proves the user owns the email.
 */
@Injectable()
export class ConsoleCodeSender extends VerificationCodeSender {
  private readonly logger = new Logger('EmailVerification');

  send(email: string, code: string): Promise<void> {
    this.logger.log(`Verification code for ${email}: ${code}`);
    return Promise.resolve();
  }
}
