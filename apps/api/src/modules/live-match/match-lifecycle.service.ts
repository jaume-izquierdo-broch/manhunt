import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleInit,
} from '@nestjs/common';
import {
  EliminationReason,
  LIVE_MATCH_STATUSES,
  type MatchDto,
  MatchStatus,
  type StartMatchInput,
  type PingRevealPayload,
  PlayerStatus,
  Team,
} from '@manhunt/types';
import type { MatchRow } from '../../infrastructure/database/schema.js';
import { assertHostInLobby } from '../lobby/domain/lobby-rules.js';
import { LobbyErrors } from '../lobby/lobby.errors.js';
import { MatchReader } from '../matches/match-reader.service.js';
import { MatchErrors } from '../matches/matches.errors.js';
import { MatchesRepository } from '../matches/matches.repository.js';
import { PositionsStore } from '../matches/positions.store.js';
import { RealtimePublisher } from '../realtime/realtime.publisher.js';
import {
  computeTimeline,
  type HuntWindow,
  huntWindowOf,
  nextPingFrom,
  pingSlot,
} from './domain/timeline.js';
import { otherTeam } from './domain/play-area.js';
import { zoneCenter } from './domain/ping-zone.js';
import {
  findPlayersNotReady,
  hasBalancedTeams,
  isHostAccurateEnough,
} from './domain/start-rules.js';
import { CatchCodesStore } from './catch-codes.store.js';
import { PlayAreaService } from './play-area.service.js';
import { LiveMatchErrors } from './live-match.errors.js';
import { MatchTimersQueue, type TimerJob } from './match-timers.queue.js';

/**
 * The match state machine:
 *
 *   LOBBY ──start()──▶ HIDING ──[hiding-end]──▶ ACTIVE ──[match-end]──▶ FINISHED (runners win)
 *                        │                          │  ├─[ping] × N (reveals runners to hunters)
 *                        │                          │  ├─catchRunner() when a hunter types a runner's code:
 *                        │                          │  │   the runner joins the hunters
 *                        │                          │  └─eliminatePlayer() for too many wrong codes, or
 *                        │                          │      for not coming back to the area in time;
 *                        │                          │      with nobody left on a team, the other wins
 *                        │                          └──finish(HUNTER) when the last runner is caught
 *                        └── end() by the host, at any point ──▶ FINISHED (nobody wins)
 *
 * Every transition is idempotent (a conditional UPDATE in the repository), so a
 * duplicated or late timer is harmless.
 */
@Injectable()
export class MatchLifecycleService
  implements OnModuleInit, OnApplicationBootstrap
{
  private readonly logger = new Logger(MatchLifecycleService.name);

  constructor(
    private readonly repo: MatchesRepository,
    private readonly reader: MatchReader,
    private readonly timers: MatchTimersQueue,
    private readonly positions: PositionsStore,
    private readonly realtime: RealtimePublisher,
    private readonly codes: CatchCodesStore,
    private readonly area: PlayAreaService,
  ) {}

  onModuleInit() {
    this.timers.setHandler((job) => this.onTimer(job));
  }

  /** After a restart or a deploy, reschedule the timers of matches in progress. */
  async onApplicationBootstrap() {
    const live = await this.repo.findLive();
    for (const match of live) {
      try {
        await this.resume(match);
      } catch (error) {
        this.logger.error(
          `Could not resume match ${match.id}: ${String(error)}`,
        );
      }
    }
    if (live.length) {
      this.logger.log(`Resumed ${live.length} match(es) in progress`);
    }
  }

  // --- Transitions ---------------------------------------------------------

  /**
   * LOBBY -> HIDING, requested by the host. The play area is centered on the
   * host, and every other player must be inside it.
   */
  async start(
    matchId: string,
    hostId: string,
    host: StartMatchInput,
  ): Promise<MatchDto> {
    const match = await this.reader.getOrThrow(matchId);
    assertHostInLobby(match, hostId);

    const players = await this.repo.listPlayerViews(matchId);
    if (!hasBalancedTeams(players)) throw LiveMatchErrors.teamsUnbalanced();
    if (!isHostAccurateEnough(host.accuracy)) {
      throw LiveMatchErrors.hostLocationInaccurate();
    }

    const now = new Date();
    const guests = players.filter((p) => p.userId !== hostId);
    const positions = await this.positions.getMany(
      matchId,
      guests.map((p) => p.userId),
    );
    const notReady = findPlayersNotReady(
      guests.map((p) => ({
        userId: p.userId,
        username: p.username,
        position: positions.find((pos) => pos.userId === p.userId) ?? null,
      })),
      host,
      now,
    );
    if (notReady.length > 0) throw LiveMatchErrors.playersNotReady(notReady);

    const timeline = computeTimeline(
      now,
      match.hidingSeconds,
      match.durationSeconds,
    );
    const started = await this.repo.markStarted(matchId, host, timeline);
    if (!started) {
      throw MatchErrors.invalidStatus('The match has already started');
    }

    const codes = await this.codes.assign(
      matchId,
      players.filter((p) => p.team === Team.RUNNER).map((p) => p.userId),
    );
    await this.scheduleTimers(started, timeline.startedAt);
    for (const p of players) this.realtime.joinTeam(matchId, p.userId, p.team);
    for (const [runnerId, code] of Object.entries(codes)) {
      this.realtime.toUser(runnerId, 'catch:code', { matchId, code });
    }

    this.logger.log(`Match ${matchId} started with ${players.length} players`);
    return this.reader.publishUpdate(matchId);
  }

  /** HIDING/ACTIVE -> FINISHED with no winner, when the host calls it off. */
  async end(matchId: string, hostId: string): Promise<MatchDto> {
    const match = await this.reader.getOrThrow(matchId);
    if (match.hostId !== hostId) throw LobbyErrors.notHost();
    if (
      !(LIVE_MATCH_STATUSES as readonly MatchStatus[]).includes(match.status)
    ) {
      throw MatchErrors.invalidStatus('The match is not being played');
    }
    await this.finish(matchId, null);
    return this.reader.toDto(await this.reader.getOrThrow(matchId));
  }

  /**
   * A player leaves the match in progress: they are out, and free to join
   * another. The host can't (they end it). With nobody left on their team,
   * the other team wins.
   */
  async leave(matchId: string, userId: string): Promise<void> {
    const { match, player } = await this.reader.getMembershipOrThrow(
      matchId,
      userId,
    );
    if (
      !(LIVE_MATCH_STATUSES as readonly MatchStatus[]).includes(match.status)
    ) {
      throw MatchErrors.invalidStatus('The match is not being played');
    }
    if (match.hostId === userId) throw LobbyErrors.hostCannotLeave();
    if (player.status !== PlayerStatus.ALIVE) return;
    await this.eliminatePlayer(matchId, userId, EliminationReason.LEFT_MATCH);
  }

  /**
   * A runner is caught and joins the hunters: from now on they get the pings
   * and the other hunters' positions, and their own goes to the hunters.
   * Catching the last free runner wins the match. Returns how many runners
   * are left, or null if it didn't count (not a free runner any more, or the
   * hunt is over).
   */
  async catchRunner(
    matchId: string,
    runnerId: string,
    hunterId: string,
  ): Promise<number | null> {
    const match = await this.repo.findById(matchId);
    if (match?.status !== MatchStatus.ACTIVE) return null;

    const now = new Date();
    // If two hunters catch the same runner at once, only the first counts.
    if (!(await this.repo.joinHunters(matchId, runnerId, hunterId, now))) {
      return null;
    }
    this.realtime.leaveTeam(matchId, runnerId, Team.RUNNER);
    this.realtime.joinTeam(matchId, runnerId, Team.HUNTER);
    // Outside the area, they were shown to the hunters: their next position
    // starts over, as a hunter.
    await this.area.release(matchId, runnerId, Team.RUNNER);

    const runnersRemaining = await this.repo.countAliveRunners(matchId);
    this.realtime.toMatch(matchId, 'player:caught', {
      matchId,
      runnerId,
      hunterId,
      at: now.toISOString(),
      runnersRemaining,
    });
    this.logger.log(
      `Match ${matchId}: runner caught, ${runnersRemaining} left`,
    );

    if (runnersRemaining === 0) {
      await this.finish(matchId, Team.HUNTER);
    } else {
      await this.reader.publishUpdate(matchId);
    }
    return runnersRemaining;
  }

  /**
   * A player broke a rule and is out of the match. With nobody left on their
   * team, the other team wins.
   */
  async eliminatePlayer(
    matchId: string,
    userId: string,
    reason: EliminationReason,
  ): Promise<void> {
    const at = new Date();
    const team = await this.repo.markEliminated(matchId, userId, reason, at);
    if (!team) return;
    await this.takeOut(matchId, userId, team);

    this.realtime.toMatch(matchId, 'player:eliminated', {
      matchId,
      userId,
      team,
      reason,
      at: at.toISOString(),
    });
    const remaining =
      team === Team.HUNTER
        ? await this.repo.countAliveHunters(matchId)
        : await this.repo.countAliveRunners(matchId);
    this.logger.log(
      `Match ${matchId}: ${team.toLowerCase()} eliminated (${reason}), ${remaining} left`,
    );

    if (remaining === 0) {
      await this.finish(matchId, otherTeam(team));
    } else {
      await this.reader.publishUpdate(matchId);
    }
  }

  /**
   * Someone eliminated stops playing: their position is dropped, they leave
   * their team's room (no more pings or positions), and if they were outside
   * the area, the other team stops seeing them.
   */
  private async takeOut(matchId: string, userId: string, team: Team) {
    await this.positions.remove(matchId, userId);
    this.realtime.leaveTeam(matchId, userId, team);
    await this.area.release(matchId, userId, team);
  }

  /** HIDING/ACTIVE -> FINISHED. `null`: nobody wins (the host ended it). Only the first call has any effect. */
  async finish(matchId: string, winnerTeam: Team | null): Promise<void> {
    const endedAt = new Date();
    const finished = await this.repo.markFinished(matchId, winnerTeam, endedAt);
    if (!finished) return;

    this.logger.log(
      `Match ${matchId} finished: ${winnerTeam ? `${winnerTeam} team wins` : 'ended by the host'}`,
    );
    await this.timers.cancel({ matchId, kind: 'match-end', seq: 0 });
    await this.positions.clear(matchId);
    await this.codes.clear(matchId);
    await this.area.clear(matchId);

    this.realtime.toMatch(matchId, 'match:finished', {
      matchId,
      winnerTeam,
      endedAt: endedAt.toISOString(),
    });
    await this.reader.publishUpdate(matchId);
  }

  // --- Timers --------------------------------------------------------------

  private async onTimer(job: TimerJob): Promise<void> {
    switch (job.kind) {
      case 'hiding-end':
        return this.beginHunt(job.matchId);
      case 'ping':
        // The first ping is due with the end of hiding: it may run before that job.
        await this.beginHunt(job.matchId);
        return this.sendPing(job.matchId, job.seq);
      case 'match-end':
        return this.finish(job.matchId, Team.RUNNER);
      case 'area-deadline':
        if (job.userId && (await this.area.isDue(job))) {
          await this.eliminatePlayer(
            job.matchId,
            job.userId,
            EliminationReason.LEFT_AREA,
          );
        }
        return;
    }
  }

  /** HIDING -> ACTIVE. */
  private async beginHunt(matchId: string): Promise<void> {
    const activated = await this.repo.markActive(matchId, new Date());
    if (!activated) return;
    this.logger.log(`Match ${matchId}: the hunt begins`);
    await this.reader.publishUpdate(matchId);
  }

  /** Reveals the free runners' positions to the hunters, then schedules the next ping. */
  private async sendPing(matchId: string, seq: number): Promise<void> {
    const match = await this.repo.findById(matchId);
    if (match?.status !== MatchStatus.ACTIVE) return;

    const aliveRunnerIds = (await this.repo.listPlayers(matchId))
      .filter((p) => p.team === Team.RUNNER && p.status === PlayerStatus.ALIVE)
      .map((p) => p.userId);
    const next = pingSlot(
      requireHuntWindow(match),
      match.pingIntervalSeconds,
      seq + 1,
    );

    const ping: PingRevealPayload = {
      matchId,
      at: new Date().toISOString(),
      runners: (await this.positions.getMany(matchId, aliveRunnerIds)).map(
        (position) =>
          zoneCenter(position, match.pingSeed, match.pingRadiusMeters),
      ),
      zoneRadiusMeters: match.pingRadiusMeters,
      nextPingAt: next?.at.toISOString() ?? null,
    };
    await this.positions.setLastPing(matchId, ping);

    this.realtime.toTeam(matchId, Team.HUNTER, 'ping:reveal', ping);
    this.realtime.toTeam(matchId, Team.RUNNER, 'ping:notice', {
      matchId,
      at: ping.at,
      nextPingAt: ping.nextPingAt,
    });

    if (next) {
      await this.timers.schedule(
        { matchId, kind: 'ping', seq: next.seq },
        next.at,
      );
    }
  }

  // --- Scheduling ----------------------------------------------------------

  private async resume(match: MatchRow): Promise<void> {
    const now = new Date();
    if (match.endsAt && match.endsAt <= now) {
      await this.finish(match.id, Team.RUNNER);
      return;
    }
    await this.scheduleTimers(match, now);
  }

  /** Schedules the end of hiding, the end of the match and the next ping. Idempotent. */
  private async scheduleTimers(match: MatchRow, now: Date): Promise<void> {
    const window = requireHuntWindow(match);
    const nextPing = nextPingFrom(now, window, match.pingIntervalSeconds);
    await Promise.all([
      this.timers.schedule(
        { matchId: match.id, kind: 'hiding-end', seq: 0 },
        window.hidingEndsAt,
      ),
      this.timers.schedule(
        { matchId: match.id, kind: 'match-end', seq: 0 },
        window.endsAt,
      ),
      nextPing &&
        this.timers.schedule(
          { matchId: match.id, kind: 'ping', seq: nextPing.seq },
          nextPing.at,
        ),
    ]);
  }
}

function requireHuntWindow(match: MatchRow): HuntWindow {
  const window = huntWindowOf(match);
  if (!window) throw new Error(`Match ${match.id} has not started yet`);
  return window;
}
