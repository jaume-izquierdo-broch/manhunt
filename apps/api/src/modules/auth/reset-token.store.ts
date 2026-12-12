import { Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { createHash, randomBytes } from 'node:crypto';
import { InjectRedis } from '../../infrastructure/redis/redis.tokens.js';

/** Time to type the new password once the code was right. */
export const RESET_TOKEN_TTL_SECONDS = 10 * 60;

const key = (token: string) =>
  `mh:reset-token:${createHash('sha256').update(token).digest('hex')}`;

/**
 * After the right reset code, a one-time token that allows setting a new
 * password, so the code itself isn't sent twice. Stored hashed, like sessions.
 */
@Injectable()
export class ResetTokenStore {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  async create(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.redis.set(key(token), userId, 'EX', RESET_TOKEN_TTL_SECONDS);
    return token;
  }

  /** The user the token was made for, or `null`; the token still works. */
  peek(token: string): Promise<string | null> {
    return this.redis.get(key(token));
  }

  /** The user the token was made for, and the token is used up; or `null`. */
  consume(token: string): Promise<string | null> {
    return this.redis.getdel(key(token));
  }
}
