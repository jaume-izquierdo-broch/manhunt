import { Logger } from '@nestjs/common';
import type { Language } from '@manhunt/types';
import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Resend } from 'resend';
import { VerificationCodeSender } from './verification-code.sender.js';
import type { CodePurpose } from './verification-code.store.js';
import { verificationEmail } from './verification-email.js';

/** The part of the Resend client this needs (tests pass a fake). */
export type ResendEmails = Pick<Resend['emails'], 'send'>;

export interface ResendSenderOptions {
  /** "Manhunt <no-reply@…>", on a domain verified in Resend. */
  from: string;
  /** Per attempt. */
  timeoutMs?: number;
  /** Before the one retry. */
  retryDelayMs?: number;
}

/** Why an email couldn't be sent, for the log. Never shown to the user. */
export class EmailNotSentError extends Error {
  constructor(
    message: string,
    readonly transient: boolean,
  ) {
    super(message);
    this.name = 'EmailNotSentError';
  }
}

/**
 * Emails the codes through Resend (resend.com).
 *
 * - Each attempt gives up after `timeoutMs`, so a slow provider doesn't hold
 *   the request.
 * - A failure that may pass (network, timeout, rate limit, 5xx) is retried
 *   once. Both attempts carry the same idempotency key, so the user never gets
 *   the same code twice.
 * - Any other failure (bad key, unverified sender…) throws straight away.
 */
export class ResendCodeSender extends VerificationCodeSender {
  private readonly logger = new Logger('Email');
  private readonly timeoutMs: number;
  private readonly retryDelayMs: number;

  constructor(
    private readonly emails: ResendEmails,
    private readonly options: ResendSenderOptions,
  ) {
    super();
    this.timeoutMs = options.timeoutMs ?? 5_000;
    this.retryDelayMs = options.retryDelayMs ?? 1_000;
  }

  async send(
    email: string,
    code: string,
    purpose: CodePurpose,
    language: Language,
  ): Promise<void> {
    const { subject, text, html } = verificationEmail(code, purpose, language);
    const payload = { from: this.options.from, to: email, subject, text, html };
    const idempotencyKey = idempotencyKeyFor(email, code, purpose);

    try {
      await this.attempt(payload, idempotencyKey);
    } catch (error) {
      if (!(error instanceof EmailNotSentError) || !error.transient) {
        throw error;
      }
      this.logger.warn(`Retrying the ${purpose} email: ${error.message}`);
      await sleep(this.retryDelayMs);
      await this.attempt(payload, idempotencyKey);
    }
  }

  private async attempt(
    payload: Parameters<ResendEmails['send']>[0],
    idempotencyKey: string,
  ): Promise<void> {
    let result: Awaited<ReturnType<ResendEmails['send']>>;
    try {
      result = await this.emails.send(payload, {
        idempotencyKey,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      // The SDK throws on a timeout or when the network fails.
      const reason = error instanceof Error ? error.message : String(error);
      throw new EmailNotSentError(`Resend unreachable: ${reason}`, true);
    }
    const { error } = result;
    if (error) {
      throw new EmailNotSentError(
        `Resend ${error.statusCode ?? '-'} ${error.name}: ${error.message}`,
        isTransient(error),
      );
    }
  }
}

function isTransient(error: {
  name: string;
  statusCode: number | null;
}): boolean {
  return (
    error.statusCode === null ||
    error.statusCode >= 500 ||
    error.name === 'rate_limit_exceeded' ||
    error.name === 'concurrent_idempotent_requests'
  );
}

/**
 * One per code: the same email, purpose and code always give the same key.
 * Hashed, so the key itself carries no address.
 */
function idempotencyKeyFor(
  email: string,
  code: string,
  purpose: CodePurpose,
): string {
  const hash = createHash('sha256')
    .update(`${email.toLowerCase()}:${purpose}:${code}`)
    .digest('hex');
  return `code-${purpose}/${hash}`;
}
