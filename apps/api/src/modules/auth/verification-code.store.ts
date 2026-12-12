import { Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { VERIFICATION_CODE_LENGTH } from '@manhunt/types';
import { InjectRedis } from '../../infrastructure/redis/redis.tokens.js';

/** How long a code works. */
export const CODE_TTL_SECONDS = 10 * 60;
/** Wrong tries before the code stops working and a new one is needed. */
export const MAX_ATTEMPTS = 5;
/** Between two codes sent to the same user. */
export const RESEND_COOLDOWN_SECONDS = 60;

const keys = {
  code: (userId: string) => `mh:verify:${userId}`,
  cooldown: (userId: string) => `mh:verify:${userId}:cooldown`,
};

export type IssueResult =
  | { sent: true; code: string; resendAfterSeconds: number }
  | { sent: false; resendAfterSeconds: number };

export type CheckResult =
  | { ok: true }
  | { ok: false; reason: 'expired' }
  | { ok: false; reason: 'wrong'; attemptsLeft: number };

/**
 * The 6-digit codes that verify a user's email, in Redis.
 *
 * - Only a hash of the code is stored, salted with the user id.
 * - A code works for 10 minutes and 5 tries; after that a new one is needed,
 *   so guessing (1 in a million per try) is out of reach.
 * - A new code can be sent once a minute, and replaces the previous one.
 */
@Injectable()
export class VerificationCodeStore {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  /** A new code for the user, unless one was sent less than a minute ago. */
  async issue(userId: string): Promise<IssueResult> {
    const started = await this.redis.set(
      keys.cooldown(userId),
      '1',
      'EX',
      RESEND_COOLDOWN_SECONDS,
      'NX',
    );
    if (!started) {
      const ttl = await this.redis.ttl(keys.cooldown(userId));
      return { sent: false, resendAfterSeconds: Math.max(ttl, 1) };
    }

    const code = randomInt(0, 10 ** VERIFICATION_CODE_LENGTH)
      .toString()
      .padStart(VERIFICATION_CODE_LENGTH, '0');
    await this.redis
      .multi()
      .del(keys.code(userId))
      .hset(keys.code(userId), { hash: hashOf(userId, code), attempts: 0 })
      .expire(keys.code(userId), CODE_TTL_SECONDS)
      .exec();
    return { sent: true, code, resendAfterSeconds: RESEND_COOLDOWN_SECONDS };
  }

  /** Checks a code; the right one is used up. */
  async check(userId: string, code: string): Promise<CheckResult> {
    const key = keys.code(userId);
    const stored = await this.redis.hget(key, 'hash');
    if (!stored) return { ok: false, reason: 'expired' };

    // Counted before comparing, atomically: parallel guesses can't get extra tries.
    const attempts = await this.redis.hincrby(key, 'attempts', 1);
    if (attempts > MAX_ATTEMPTS) {
      await this.redis.del(key);
      return { ok: false, reason: 'expired' };
    }

    if (sameHash(stored, hashOf(userId, code))) {
      await this.redis.del(key, keys.cooldown(userId));
      return { ok: true };
    }
    if (attempts === MAX_ATTEMPTS) {
      await this.redis.del(key);
      return { ok: false, reason: 'expired' };
    }
    return {
      ok: false,
      reason: 'wrong',
      attemptsLeft: MAX_ATTEMPTS - attempts,
    };
  }
}

function hashOf(userId: string, code: string) {
  return createHash('sha256').update(`${userId}:${code}`).digest('hex');
}

function sameHash(a: string, b: string) {
  return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}
