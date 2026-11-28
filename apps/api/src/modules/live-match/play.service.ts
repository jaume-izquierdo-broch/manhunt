import { Injectable } from '@nestjs/common';
import {
  CATCH_REQUEST_MS,
  type CatchResult,
  LIVE_MATCH_STATUSES,
  type LocationUpdatePayload,
  type MatchSnapshot,
  MatchStatus,
  PlayerStatus,
  type PositionDto,
  Team,
} from '@manhunt/types';
import type { MatchRow } from '../../infrastructure/database/schema.js';
import { LobbyService } from '../lobby/lobby.service.js';
import { MatchReader } from '../matches/match-reader.service.js';
import { MatchesRepository } from '../matches/matches.repository.js';
import { PositionsStore } from '../matches/positions.store.js';
import { RealtimePublisher } from '../realtime/realtime.publisher.js';
import { CatchCodesStore } from './catch-codes.store.js';
import { MAX_WRONG_CODES } from './domain/catch-codes.js';
import { isInReach, runnersInReach } from './domain/catch-reach.js';
import { huntWindowOf, nextPingFrom } from './domain/timeline.js';
import { LiveMatchErrors } from './live-match.errors.js';
import { MatchLifecycleService } from './match-lifecycle.service.js';

const isLive = (match: MatchRow) =>
  (LIVE_MATCH_STATUSES as readonly MatchStatus[]).includes(match.status);

/** Player actions during a match (they arrive over WebSocket). */
@Injectable()
export class PlayService {
  constructor(
    private readonly repo: MatchesRepository,
    private readonly reader: MatchReader,
    private readonly positions: PositionsStore,
    private readonly realtime: RealtimePublisher,
    private readonly lifecycle: MatchLifecycleService,
    private readonly lobby: LobbyService,
    private readonly codes: CatchCodesStore,
  ) {}

  /** Everything a client needs to render the match, on first load or after reconnecting. */
  async snapshot(userId: string, matchId: string): Promise<MatchSnapshot> {
    const { match, player } = await this.reader.getMembershipOrThrow(
      matchId,
      userId,
    );
    const now = new Date();
    const live = isLive(match);

    const teammateIds = (await this.repo.listPlayers(matchId))
      .filter((p) => p.team === player.team && p.userId !== userId)
      .map((p) => p.userId);
    const window = huntWindowOf(match);
    const nextPing =
      live && window
        ? nextPingFrom(now, window, match.pingIntervalSeconds)
        : null;

    return {
      match: await this.reader.toDto(match),
      me: { userId, team: player.team, status: player.status },
      teammates: live ? await this.positions.getMany(matchId, teammateIds) : [],
      lastPing:
        live && player.team === Team.HUNTER
          ? await this.positions.getLastPing(matchId)
          : null,
      myCatchCode:
        live &&
        player.team === Team.RUNNER &&
        player.status === PlayerStatus.ALIVE
          ? await this.codes.get(matchId, userId)
          : null,
      runnersInReach:
        match.status === MatchStatus.ACTIVE && player.team === Team.HUNTER
          ? (await this.reach(matchId, now)).of(userId)
          : [],
      nextPingAt: nextPing?.at.toISOString() ?? null,
      serverTime: now.toISOString(),
    };
  }

  /** In the lobby, shows who is ready; in a live match, forwards it to the player's teammates. */
  async updateLocation(
    userId: string,
    matchId: string,
    input: LocationUpdatePayload,
  ): Promise<{ at: string }> {
    const { match, player } = await this.reader.getMembershipOrThrow(
      matchId,
      userId,
    );
    if (match.status === MatchStatus.LOBBY) {
      return this.lobby.reportLocation(match, userId, input);
    }
    if (!isLive(match)) throw LiveMatchErrors.notPlaying();
    if (player.status !== PlayerStatus.ALIVE)
      throw LiveMatchErrors.youAreCaught();

    const position: PositionDto = {
      userId,
      lat: input.lat,
      lng: input.lng,
      accuracy: input.accuracy ?? null,
      at: new Date().toISOString(),
    };
    await this.positions.set(matchId, position);
    this.realtime.toTeammates(
      matchId,
      player.team,
      userId,
      'player:position',
      position,
    );
    if (match.status === MatchStatus.ACTIVE) {
      await this.publishReach(matchId, userId, player.team);
    }
    return { at: position.at };
  }

  /**
   * A hunter within reach taps "Catch": the runner's phone shows their code
   * until `expiresAt`, so the hunter can type it.
   */
  async startCatch(
    hunterId: string,
    matchId: string,
    runnerId: string,
  ): Promise<{ expiresAt: string }> {
    await this.assertCanCatch(hunterId, matchId, runnerId);
    const expiresAt = new Date(Date.now() + CATCH_REQUEST_MS).toISOString();
    this.realtime.toUser(runnerId, 'catch:requested', {
      matchId,
      hunterId,
      expiresAt,
    });
    return { expiresAt };
  }

  /**
   * A hunter tagged a runner and types the code the runner showed them.
   * After a few wrong codes the hunter has to wait, so codes can't be guessed.
   */
  async attemptCatch(
    hunterId: string,
    matchId: string,
    runnerId: string,
    code: string,
  ): Promise<CatchResult> {
    await this.assertCanCatch(hunterId, matchId, runnerId);

    const wrong = await this.codes.wrongCount(matchId, hunterId, runnerId);
    if (wrong >= MAX_WRONG_CODES) throw LiveMatchErrors.tooManyWrongCodes();
    if ((await this.codes.get(matchId, runnerId)) !== code) {
      const total = await this.codes.addWrong(matchId, hunterId, runnerId);
      throw LiveMatchErrors.wrongCatchCode(MAX_WRONG_CODES - total);
    }

    const runnersRemaining = await this.lifecycle.catchRunner(
      matchId,
      runnerId,
      hunterId,
    );
    if (runnersRemaining === null) throw LiveMatchErrors.runnerAlreadyCaught();
    return { runnerId, runnersRemaining };
  }

  /** During the hunt, a hunter can catch a free runner within reach. */
  private async assertCanCatch(
    hunterId: string,
    matchId: string,
    runnerId: string,
  ): Promise<void> {
    const { match, player: hunter } = await this.reader.getMembershipOrThrow(
      matchId,
      hunterId,
    );
    if (match.status !== MatchStatus.ACTIVE)
      throw LiveMatchErrors.notHuntingPhase();
    if (hunter.team !== Team.HUNTER) throw LiveMatchErrors.notHunter();

    const runner = await this.repo.getPlayer(matchId, runnerId);
    if (runner?.team !== Team.RUNNER) throw LiveMatchErrors.notRunner();
    if (runner.status !== PlayerStatus.ALIVE) {
      throw LiveMatchErrors.runnerAlreadyCaught();
    }

    const [hunterAt, runnerAt] = await Promise.all([
      this.positions.get(matchId, hunterId),
      this.positions.get(matchId, runnerId),
    ]);
    if (!isInReach(hunterAt, runnerAt, new Date())) {
      throw LiveMatchErrors.tooFar();
    }
  }

  /** Who each hunter can catch right now, from everyone's latest position. */
  private async reach(matchId: string, now: Date) {
    const players = await this.repo.listPlayers(matchId);
    const hunterIds = players
      .filter((p) => p.team === Team.HUNTER)
      .map((p) => p.userId);
    const runnerIds = players
      .filter((p) => p.team === Team.RUNNER && p.status === PlayerStatus.ALIVE)
      .map((p) => p.userId);
    const positions = await this.positions.getMany(matchId, [
      ...hunterIds,
      ...runnerIds,
    ]);
    const runners = positions.filter((p) => runnerIds.includes(p.userId));
    const positionOf = (id: string) =>
      positions.find((p) => p.userId === id) ?? null;
    return {
      hunterIds,
      of: (hunterId: string) =>
        runnersInReach(positionOf(hunterId), runners, now),
    };
  }

  /** After someone moves, tells the hunters it concerns who they can catch. */
  private async publishReach(matchId: string, moverId: string, team: Team) {
    const reach = await this.reach(matchId, new Date());
    const hunters = team === Team.HUNTER ? [moverId] : reach.hunterIds;
    for (const hunterId of hunters) {
      this.realtime.toUser(hunterId, 'catch:reach', {
        matchId,
        runnerIds: reach.of(hunterId),
      });
    }
  }
}
