import { Injectable } from '@nestjs/common';
import {
  canCatchFrom,
  type CatchResult,
  EliminationReason,
  LIVE_MATCH_STATUSES,
  type LocationUpdatePayload,
  MAX_WRONG_CODES,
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
import { otherTeam } from './domain/play-area.js';
import { huntWindowOf, nextPingFrom } from './domain/timeline.js';
import { LiveMatchErrors } from './live-match.errors.js';
import { MatchLifecycleService } from './match-lifecycle.service.js';
import { PlayAreaService } from './play-area.service.js';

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
    private readonly area: PlayAreaService,
  ) {}

  /**
   * Everything a client needs to render the match, on first load or after
   * reconnecting. A player who is out (eliminated) gets only the match
   * itself: nothing they could pass on to the players still in it.
   */
  async snapshot(userId: string, matchId: string): Promise<MatchSnapshot> {
    const { match, player } = await this.reader.getMembershipOrThrow(
      matchId,
      userId,
    );
    const now = new Date();
    const playing = isLive(match) && player.status === PlayerStatus.ALIVE;
    const isHunter = player.team === Team.HUNTER;

    const players = await this.repo.listPlayers(matchId);
    const alive = (team: Team) =>
      players
        .filter((p) => p.team === team && p.status === PlayerStatus.ALIVE)
        .map((p) => p.userId);
    const outside = playing ? await this.area.outside(matchId) : [];
    const exposedIds = alive(otherTeam(player.team)).filter((id) =>
      outside.includes(id),
    );
    const window = huntWindowOf(match);
    const nextPing =
      playing && window
        ? nextPingFrom(now, window, match.pingIntervalSeconds)
        : null;

    return {
      match: await this.reader.toDto(match),
      me: { userId, team: player.team, status: player.status },
      teammates:
        playing && isHunter
          ? await this.positions.getMany(
              matchId,
              alive(Team.HUNTER).filter((id) => id !== userId),
            )
          : [],
      lastPing:
        playing && isHunter ? await this.positions.getLastPing(matchId) : null,
      myCatchCode:
        playing && !isHunter ? await this.codes.get(matchId, userId) : null,
      outsideUntil: playing
        ? await this.area.outsideUntil(matchId, userId)
        : null,
      exposed:
        playing && match.status === MatchStatus.ACTIVE
          ? await this.positions.getMany(matchId, exposedIds)
          : [],
      nextPingAt: nextPing?.at.toISOString() ?? null,
      serverTime: now.toISOString(),
    };
  }

  /**
   * In the lobby, shows who is ready. In a live match: hunters see each
   * other, runners play alone, and leaving the play area starts a countdown.
   */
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
    if (player.team === Team.HUNTER) {
      this.realtime.toTeammates(
        matchId,
        Team.HUNTER,
        userId,
        'player:position',
        position,
      );
    }
    await this.area.track(match, player.team, position);
    return { at: position.at };
  }

  /**
   * A hunter tagged a runner and types the code the runner showed them. The
   * code says whose it is, so the hunter doesn't need to know who they caught.
   * Each hunter gets a few wrong codes for the whole match; the last one puts
   * them out, so guessing codes doesn't pay. A runner who just joined the
   * hunters has to wait a moment before catching.
   */
  async attemptCatch(
    hunterId: string,
    matchId: string,
    code: string,
  ): Promise<CatchResult> {
    const { match, player: hunter } = await this.reader.getMembershipOrThrow(
      matchId,
      hunterId,
    );
    if (match.status !== MatchStatus.ACTIVE)
      throw LiveMatchErrors.notHuntingPhase();
    if (hunter.team !== Team.HUNTER) throw LiveMatchErrors.notHunter();
    if (hunter.status !== PlayerStatus.ALIVE) throw LiveMatchErrors.youAreOut();
    const waitMs = canCatchFrom(hunter) - Date.now();
    if (waitMs > 0) {
      throw LiveMatchErrors.notHuntingYet(Math.ceil(waitMs / 1000));
    }

    const runnerId = await this.codes.runnerWithCode(matchId, code);
    if (!runnerId) {
      const wrong = await this.codes.addWrong(matchId, hunterId);
      if (wrong < MAX_WRONG_CODES) {
        throw LiveMatchErrors.wrongCatchCode(MAX_WRONG_CODES - wrong);
      }
      await this.lifecycle.eliminatePlayer(
        matchId,
        hunterId,
        EliminationReason.WRONG_CODES,
      );
      throw LiveMatchErrors.hunterEliminated();
    }

    const runnersRemaining = await this.lifecycle.catchRunner(
      matchId,
      runnerId,
      hunterId,
    );
    if (runnersRemaining === null) throw LiveMatchErrors.runnerAlreadyOut();
    return { runnerId, runnersRemaining };
  }
}
