import { Injectable } from '@nestjs/common';
import {
  MatchStatus,
  type PlayArea,
  type PositionDto,
  type Team,
} from '@manhunt/types';
import { type Env, InjectEnv } from '../../config/env.js';
import type { Redis } from 'ioredis';
import type { MatchRow } from '../../infrastructure/database/schema.js';
import { InjectRedis } from '../../infrastructure/redis/redis.tokens.js';
import { RealtimePublisher } from '../realtime/realtime.publisher.js';
import { isOutsideArea, otherTeam } from './domain/play-area.js';
import { MatchTimersQueue, type TimerJob } from './match-timers.queue.js';

/** Longer than any match, in case one is never cleaned up. */
const TTL_SECONDS = 12 * 60 * 60;
const key = (matchId: string) => `mh:match:${matchId}:outside`;

const playAreaOf = (match: MatchRow): PlayArea | null =>
  match.centerLat !== null && match.centerLng !== null
    ? {
        lat: match.centerLat,
        lng: match.centerLng,
        radiusMeters: match.radiusMeters,
      }
    : null;

/** The timer that puts a player out if they aren't back in time. */
const deadlineTimer = (
  matchId: string,
  userId: string,
  eliminatesAt: string,
): TimerJob => ({
  matchId,
  kind: 'area-deadline',
  userId,
  seq: Date.parse(eliminatesAt),
});

/**
 * Leaving the play area. A player outside has a while to come back; during
 * the hunt, the other team sees them meanwhile. Who is outside, and until
 * when, lives in Redis (userId -> deadline). The elimination itself happens in
 * `MatchLifecycleService` when the deadline timer fires.
 */
@Injectable()
export class PlayAreaService {
  constructor(
    @InjectEnv() private readonly env: Env,
    @InjectRedis() private readonly redis: Redis,
    private readonly timers: MatchTimersQueue,
    private readonly realtime: RealtimePublisher,
  ) {}

  /** After a live position: starts or stops the player's countdown, and shows them to the other team. */
  async track(match: MatchRow, team: Team, position: PositionDto) {
    const area = playAreaOf(match);
    if (!area) return;
    const { userId } = position;
    if (!isOutsideArea(position, area)) {
      await this.release(match.id, userId, team);
      return;
    }

    const proposed = new Date(Date.now() + this.env.AREA_GRACE_SECONDS * 1000);
    const isNew =
      (await this.redis.hsetnx(
        key(match.id),
        userId,
        proposed.toISOString(),
      )) === 1;
    if (isNew) {
      await this.redis.expire(key(match.id), TTL_SECONDS);
      const eliminatesAt = proposed.toISOString();
      await this.timers.schedule(
        deadlineTimer(match.id, userId, eliminatesAt),
        proposed,
      );
      this.realtime.toUser(userId, 'area:warning', {
        matchId: match.id,
        eliminatesAt,
      });
    }
    if (match.status === MatchStatus.ACTIVE) {
      this.realtime.toTeam(match.id, otherTeam(team), 'player:exposed', {
        matchId: match.id,
        userId,
        position,
      });
    }
  }

  /** Back inside, or out of the match: the countdown stops and the other team stops seeing them. */
  async release(matchId: string, userId: string, team: Team) {
    const eliminatesAt = await this.redis.hget(key(matchId), userId);
    if (!eliminatesAt) return;
    await this.redis.hdel(key(matchId), userId);
    await this.timers.cancel(deadlineTimer(matchId, userId, eliminatesAt));
    this.realtime.toUser(userId, 'area:warning', {
      matchId,
      eliminatesAt: null,
    });
    this.realtime.toTeam(matchId, otherTeam(team), 'player:exposed', {
      matchId,
      userId,
      position: null,
    });
  }

  /** Whether a deadline timer still stands: the player is outside since then. */
  async isDue(job: TimerJob): Promise<boolean> {
    if (!job.userId) return false;
    const eliminatesAt = await this.redis.hget(key(job.matchId), job.userId);
    return !!eliminatesAt && Date.parse(eliminatesAt) === job.seq;
  }

  /** Until when the player has to come back, if they're outside. */
  async outsideUntil(matchId: string, userId: string): Promise<string | null> {
    return this.redis.hget(key(matchId), userId);
  }

  /** Everyone outside the area right now. */
  async outside(matchId: string): Promise<string[]> {
    return Object.keys(await this.redis.hgetall(key(matchId)));
  }

  /** Called when the match ends. */
  async clear(matchId: string) {
    await this.redis.del(key(matchId));
  }
}
