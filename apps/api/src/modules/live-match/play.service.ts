import { Injectable } from '@nestjs/common';
import {
  CATCH_REQUEST_MS,
  MAX_WRONG_CODES,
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
    if (player.status !== PlayerStatus.ALIVE) throw LiveMatchErrors.youAreOut();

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
    return { at: position.at };
  }

  /**
   * A hunter taps "Catch": the runner's phone shows their code until
   * `expiresAt`, so the hunter can type it. It works from anywhere, so it
   * never tells the hunter where the runner is. Tapping again before it
   * expires sends the same request, which doesn't alert the runner again.
   */
  async startCatch(
    hunterId: string,
    matchId: string,
    runnerId: string,
  ): Promise<{ expiresAt: string }> {
    await this.assertCanCatch(hunterId, matchId, runnerId);
    const expiresAt = await this.codes.openRequest(
      matchId,
      hunterId,
      runnerId,
      new Date(Date.now() + CATCH_REQUEST_MS).toISOString(),
    );
    this.realtime.toUser(runnerId, 'catch:requested', {
      matchId,
      hunterId,
      expiresAt,
    });
    return { expiresAt };
  }

  /** The hunter closed the code screen without catching: the runner hides the code. */
  async cancelCatch(
    hunterId: string,
    matchId: string,
    runnerId: string,
  ): Promise<null> {
    const { player } = await this.reader.getMembershipOrThrow(
      matchId,
      hunterId,
    );
    if (player.team !== Team.HUNTER) throw LiveMatchErrors.notHunter();
    await this.codes.closeRequest(matchId, hunterId, runnerId);
    this.realtime.toUser(runnerId, 'catch:cancelled', { matchId, hunterId });
    return null;
  }

  /**
   * A hunter tagged a runner and types the code the runner showed them. Each
   * hunter gets a few wrong codes for the whole match; the last one puts them
   * out, so guessing codes doesn't pay.
   */
  async attemptCatch(
    hunterId: string,
    matchId: string,
    runnerId: string,
    code: string,
  ): Promise<CatchResult> {
    await this.assertCanCatch(hunterId, matchId, runnerId);

    if ((await this.codes.get(matchId, runnerId)) !== code) {
      const wrong = await this.codes.addWrong(matchId, hunterId);
      if (wrong < MAX_WRONG_CODES) {
        throw LiveMatchErrors.wrongCatchCode(MAX_WRONG_CODES - wrong);
      }
      await this.lifecycle.eliminateHunter(matchId, hunterId);
      throw LiveMatchErrors.hunterEliminated();
    }

    const runnersRemaining = await this.lifecycle.catchRunner(
      matchId,
      runnerId,
      hunterId,
    );
    if (runnersRemaining === null) throw LiveMatchErrors.runnerAlreadyCaught();
    return { runnerId, runnersRemaining };
  }

  /** During the hunt, a hunter can catch a free runner. */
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
    if (hunter.status !== PlayerStatus.ALIVE) throw LiveMatchErrors.youAreOut();

    const runner = await this.repo.getPlayer(matchId, runnerId);
    if (runner?.team !== Team.RUNNER) throw LiveMatchErrors.notRunner();
    if (runner.status !== PlayerStatus.ALIVE) {
      throw LiveMatchErrors.runnerAlreadyCaught();
    }
  }
}
