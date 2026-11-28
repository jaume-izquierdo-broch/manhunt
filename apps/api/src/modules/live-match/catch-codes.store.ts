import { Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { InjectRedis } from '../../infrastructure/redis/redis.tokens.js';
import {
  generateCatchCode,
  WRONG_CODES_LOCK_MS,
} from './domain/catch-codes.js';

/** Longer than any match, in case one is never cleaned up. */
const TTL_SECONDS = 12 * 60 * 60;

const keys = {
  codes: (matchId: string) => `mh:match:${matchId}:catch-codes`,
  wrong: (matchId: string, hunterId: string, runnerId: string) =>
    `mh:match:${matchId}:wrong-codes:${hunterId}:${runnerId}`,
};

/** Each runner's catch code, and the wrong codes each hunter typed, in Redis. */
@Injectable()
export class CatchCodesStore {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  /** A new code for every runner, when the match starts. Returns them by runner. */
  async assign(
    matchId: string,
    runnerIds: string[],
  ): Promise<Record<string, string>> {
    const codes = Object.fromEntries(
      runnerIds.map((id) => [id, generateCatchCode()]),
    );
    if (runnerIds.length === 0) return codes;
    const key = keys.codes(matchId);
    await this.redis.multi().hset(key, codes).expire(key, TTL_SECONDS).exec();
    return codes;
  }

  async get(matchId: string, runnerId: string): Promise<string | null> {
    return this.redis.hget(keys.codes(matchId), runnerId);
  }

  /** Wrong codes this hunter typed for this runner in the last minute. */
  async wrongCount(
    matchId: string,
    hunterId: string,
    runnerId: string,
  ): Promise<number> {
    const count = await this.redis.get(keys.wrong(matchId, hunterId, runnerId));
    return Number(count ?? 0);
  }

  /** Counts one more wrong code and returns the total. */
  async addWrong(
    matchId: string,
    hunterId: string,
    runnerId: string,
  ): Promise<number> {
    const key = keys.wrong(matchId, hunterId, runnerId);
    const [[, count]] = (await this.redis
      .multi()
      .incr(key)
      .pexpire(key, WRONG_CODES_LOCK_MS)
      .exec()) as [[null, number], unknown];
    return count;
  }

  /** Called when the match ends. Wrong-code counters expire on their own. */
  async clear(matchId: string): Promise<void> {
    await this.redis.del(keys.codes(matchId));
  }
}
