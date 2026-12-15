import { Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { InjectRedis } from '../../infrastructure/redis/redis.tokens.js';
import { MATCH_KEY_TTL_SECONDS } from '../matches/positions.store.js';
import { generateCatchCode } from './domain/catch-codes.js';

const keys = {
  codes: (matchId: string) => `mh:match:${matchId}:catch-codes`,
  wrong: (matchId: string) => `mh:match:${matchId}:wrong-codes`,
};

/** Each runner's catch code, and the wrong codes each hunter typed, in Redis. */
@Injectable()
export class CatchCodesStore {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  /**
   * A new code for every runner, when the match starts, all different: a code
   * says whose it is. Returns them by runner.
   */
  async assign(
    matchId: string,
    runnerIds: string[],
  ): Promise<Record<string, string>> {
    const used = new Set<string>();
    const codes: Record<string, string> = {};
    for (const runnerId of runnerIds) {
      let code = generateCatchCode();
      while (used.has(code)) code = generateCatchCode();
      used.add(code);
      codes[runnerId] = code;
    }
    if (runnerIds.length === 0) return codes;
    const key = keys.codes(matchId);
    await this.redis
      .multi()
      .hset(key, codes)
      .expire(key, MATCH_KEY_TTL_SECONDS)
      .exec();
    return codes;
  }

  async get(matchId: string, runnerId: string): Promise<string | null> {
    return this.redis.hget(keys.codes(matchId), runnerId);
  }

  /** Whose code it is, if anyone's. */
  async runnerWithCode(matchId: string, code: string): Promise<string | null> {
    const codes = await this.redis.hgetall(keys.codes(matchId));
    return (
      Object.entries(codes).find(
        ([, runnerCode]) => runnerCode === code,
      )?.[0] ?? null
    );
  }

  /** Counts one more wrong code by this hunter in this match and returns the total. */
  async addWrong(matchId: string, hunterId: string): Promise<number> {
    const key = keys.wrong(matchId);
    const [[, total]] = (await this.redis
      .multi()
      .hincrby(key, hunterId, 1)
      .expire(key, MATCH_KEY_TTL_SECONDS)
      .exec()) as [[null, number], unknown];
    return total;
  }

  /** Called when the match ends. */
  async clear(matchId: string): Promise<void> {
    await this.redis.del(keys.codes(matchId), keys.wrong(matchId));
  }
}
