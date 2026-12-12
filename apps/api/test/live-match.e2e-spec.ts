import {
  JOIN_HUNT_DELAY_SECONDS,
  type MatchDto,
  type PingRevealPayload,
} from '@manhunt/types';
import { distanceMeters } from '../src/common/geo/geo.js';
import { type ClientSocket, emit, waitFor } from './support/socket.js';
import {
  metersNorth,
  ORIGIN,
  type TestPlayer,
  useTestApp,
} from './support/test-app.js';

describe('live match', () => {
  const t = useTestApp();

  interface Setup {
    match: MatchDto;
    hunter: TestPlayer;
    runner: TestPlayer;
    hunterSocket: ClientSocket;
    runnerSocket: ClientSocket;
    /** Every ping the hunter gets, from the start (the first comes as the hunt begins). */
    reveals: PingRevealPayload[];
    /** The runner's catch code, as their app gets it. */
    runnerCode: string;
  }

  /** A hunter and a runner, both subscribed, with the match already ACTIVE (no hiding phase). */
  async function startedMatch(
    pingIntervalSeconds = 60,
    pingRadiusMeters = 0,
  ): Promise<Setup> {
    const hunter = await t.register('hunter');
    const runner = await t.register('runner');
    const match = (
      await hunter.api
        .post('/lobbies', {
          radiusMeters: 500,
          hidingSeconds: 0,
          durationSeconds: 600,
          pingIntervalSeconds,
          pingRadiusMeters,
        })
        .expect(201)
    ).body as MatchDto;
    await runner.api
      .post('/lobbies/join', { joinCode: match.joinCode })
      .expect(200);

    const [hunterSocket, runnerSocket] = await Promise.all([
      hunter.connect(),
      runner.connect(),
    ]);
    for (const socket of [hunterSocket, runnerSocket]) {
      const ack = await emit(socket, 'match:subscribe', { matchId: match.id });
      expect(ack.ok).toBe(true);
    }

    await emit(runnerSocket, 'location:update', ORIGIN);

    const reveals: PingRevealPayload[] = [];
    hunterSocket.on('ping:reveal', (ping) => reveals.push(ping));
    const active = waitFor(
      runnerSocket,
      'match:updated',
      (m) => m.status === 'ACTIVE',
    );
    const codeAtStart = waitFor(runnerSocket, 'catch:code');
    const started = await hunter.api
      .post(`/matches/${match.id}/start`, ORIGIN)
      .expect(200);
    // With no time to hide, the hunt may already be on by the time it answers.
    expect(['HIDING', 'ACTIVE']).toContain((started.body as MatchDto).status);
    await active;

    const runnerCode = await codeOf(runnerSocket, match.id);
    // The same code also arrives on its own when the match starts.
    expect(await codeAtStart).toEqual({ matchId: match.id, code: runnerCode });

    return {
      match,
      hunter,
      runner,
      hunterSocket,
      runnerSocket,
      reveals,
      runnerCode,
    };
  }

  interface Seat {
    player: TestPlayer;
    socket: ClientSocket;
  }

  /**
   * A live match (no hiding phase) with these hunters and runners, everyone
   * subscribed. The first hunter is the host.
   */
  async function liveMatchWith(hunters: string[], runners: string[]) {
    const [hostName = 'host', ...otherHunters] = hunters;
    const host = await t.register(hostName);
    const match = (
      await host.api
        .post('/lobbies', { hidingSeconds: 0, durationSeconds: 600 })
        .expect(201)
    ).body as MatchDto;

    const seats = new Map<string, Seat>();
    const sit = async (name: string, player: TestPlayer) => {
      const socket = await player.connect();
      await emit(socket, 'match:subscribe', { matchId: match.id });
      seats.set(name, { player, socket });
    };
    await sit(hostName, host);
    for (const name of [...otherHunters, ...runners]) {
      const player = await t.register(name);
      await player.api
        .post('/lobbies/join', { joinCode: match.joinCode })
        .expect(200);
      if (otherHunters.includes(name)) {
        await host.api
          .patch(`/lobbies/${match.id}/players/${player.user.id}`, {
            team: 'HUNTER',
          })
          .expect(200);
      }
      await sit(name, player);
    }

    const seat = (name: string): Seat => {
      const found = seats.get(name);
      if (!found) throw new Error(`No player called ${name}`);
      return found;
    };
    for (const name of [...otherHunters, ...runners]) {
      await emit(seat(name).socket, 'location:update', ORIGIN);
    }
    const active = waitFor(
      seat(hostName).socket,
      'match:updated',
      (m) => m.status === 'ACTIVE',
    );
    await host.api.post(`/matches/${match.id}/start`, ORIGIN).expect(200);
    await active;
    return { match, seat };
  }

  async function codeOf(socket: ClientSocket, matchId: string) {
    const snapshot = await emit(socket, 'match:subscribe', { matchId });
    const code = snapshot.ok ? snapshot.data.myCatchCode : null;
    if (!code) throw new Error('No catch code');
    return code;
  }

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  /** Runs `action` as if `ms` had passed, for the server's clock checks. */
  async function later<T>(ms: number, action: () => Promise<T>) {
    const realNow = Date.now;
    const clock = vi
      .spyOn(Date, 'now')
      .mockImplementation(() => realNow() + ms);
    try {
      return await action();
    } finally {
      clock.mockRestore();
    }
  }

  it('unsubscribing stops the match events but keeps the socket open', async () => {
    const host = await t.register('host');
    const ana = await t.register('ana');
    const bob = await t.register('bob');
    const match = (
      await host.api
        .post('/lobbies', {
          radiusMeters: 500,
          hidingSeconds: 0,
          durationSeconds: 600,
          pingIntervalSeconds: 60,
        })
        .expect(201)
    ).body as MatchDto;
    await ana.api
      .post('/lobbies/join', { joinCode: match.joinCode })
      .expect(200);
    const [hostSocket, anaSocket] = await Promise.all([
      host.connect(),
      ana.connect(),
    ]);
    for (const socket of [hostSocket, anaSocket]) {
      await emit(socket, 'match:subscribe', { matchId: match.id });
    }

    const left = await emit(anaSocket, 'match:unsubscribe', {
      matchId: match.id,
    });
    expect(left).toEqual({ ok: true, data: null });

    let anaGotUpdate = false;
    anaSocket.on('match:updated', () => (anaGotUpdate = true));
    const hostGotUpdate = waitFor(
      hostSocket,
      'match:updated',
      (m) => m.players.length === 3,
    );
    await bob.api
      .post('/lobbies/join', { joinCode: match.joinCode })
      .expect(200);
    await hostGotUpdate;
    await wait(300);

    expect(anaGotUpdate).toBe(false);
    expect(anaSocket.connected).toBe(true);
  });

  it('only the host can start the match, and only once', async () => {
    const { match, hunter, runner } = await startedMatch();
    await runner.api.post(`/matches/${match.id}/start`, ORIGIN).expect(403);
    const again = await hunter.api
      .post(`/matches/${match.id}/start`, ORIGIN)
      .expect(409);
    expect(again.body.code).toBe('INVALID_MATCH_STATUS');
  });

  it('hunters see each other live; runners see nobody', async () => {
    const { seat } = await liveMatchWith(['hal', 'hugo'], ['ana', 'bob']);
    const seen: Record<string, number> = { hugo: 0, ana: 0, bob: 0 };
    for (const name of Object.keys(seen)) {
      seat(name).socket.on(
        'player:position',
        () => (seen[name] = (seen[name] ?? 0) + 1),
      );
    }

    await emit(seat('hal').socket, 'location:update', ORIGIN);
    await emit(seat('ana').socket, 'location:update', metersNorth(50));
    await wait(300);

    expect(seen).toEqual({ hugo: 1, ana: 0, bob: 0 });
  });

  it('takes the location over HTTP too, for a phone in the background', async () => {
    const { match, seat } = await liveMatchWith(['hal', 'hugo'], ['ana']);
    let seen = 0;
    seat('hugo').socket.on('player:position', () => (seen += 1));

    const sent = await seat('hal')
      .player.api.post(`/matches/${match.id}/location`, metersNorth(10))
      .expect(200);
    expect(sent.body.at).toEqual(expect.any(String));
    await seat('ana')
      .player.api.post(`/matches/${match.id}/location`, { lat: 999, lng: 0 })
      .expect(400);
    await wait(300);

    expect(seen).toBe(1);
  });

  it('validates catch attempts', async () => {
    const { hunterSocket, runnerSocket, runnerCode } = await startedMatch();
    const attempt = (socket: ClientSocket, code: string) =>
      emit(socket, 'catch:attempt', { code });

    // Runners cannot catch
    expect(await attempt(runnerSocket, runnerCode)).toMatchObject({
      ok: false,
      error: { code: 'NOT_A_HUNTER' },
    });

    // Invalid codes
    for (const bad of ['12a4', '123']) {
      expect(await attempt(hunterSocket, bad)).toMatchObject({
        ok: false,
        error: { code: 'VALIDATION_ERROR' },
      });
    }
  });

  it('the code alone says who was caught; catching the last runner wins', async () => {
    const { match, hunter, runner, hunterSocket, runnerSocket, runnerCode } =
      await startedMatch();
    expect(runnerCode).toMatch(/^\d{4}$/);

    const caught = waitFor(runnerSocket, 'player:caught');
    const finished = waitFor(runnerSocket, 'match:finished');
    const result = await emit(hunterSocket, 'catch:attempt', {
      code: runnerCode,
    });

    expect(result).toEqual({
      ok: true,
      data: { runnerId: runner.user.id, runnersRemaining: 0 },
    });
    expect(await caught).toMatchObject({
      runnerId: runner.user.id,
      hunterId: hunter.user.id,
    });
    expect(await finished).toMatchObject({
      matchId: match.id,
      winnerTeam: 'HUNTER',
    });

    const final = (await runner.api.get(`/matches/${match.id}`).expect(200))
      .body as MatchDto;
    expect(final).toMatchObject({ status: 'FINISHED', winnerTeam: 'HUNTER' });
    expect(
      final.players.find((p) => p.userId === runner.user.id),
    ).toMatchObject({
      team: 'HUNTER',
      status: 'ALIVE',
      caughtBy: hunter.user.id,
    });

    // The match is over: no more positions, and nobody has an open match.
    expect(await emit(runnerSocket, 'location:update', ORIGIN)).toMatchObject({
      ok: false,
    });
    await runner.api.get('/matches/current').expect(200, { match: null });
  });

  it('a caught runner joins the hunters, and can catch after a moment', async () => {
    const { match, seat } = await liveMatchWith(['hal'], ['ana', 'bob']);
    const anaCode = await codeOf(seat('ana').socket, match.id);
    const bobCode = await codeOf(seat('bob').socket, match.id);
    expect(anaCode).not.toBe(bobCode);

    // The hunter only types the code: the server knows it's Ana
    const caught = waitFor(seat('bob').socket, 'player:caught');
    expect(
      await emit(seat('hal').socket, 'catch:attempt', { code: anaCode }),
    ).toEqual({
      ok: true,
      data: { runnerId: seat('ana').player.user.id, runnersRemaining: 1 },
    });
    expect(await caught).toMatchObject({
      runnerId: seat('ana').player.user.id,
      hunterId: seat('hal').player.user.id,
      runnersRemaining: 1,
    });

    const snapshot = await emit(seat('ana').socket, 'match:subscribe', {
      matchId: match.id,
    });
    expect(snapshot.ok && snapshot.data).toMatchObject({
      me: { team: 'HUNTER', status: 'ALIVE' },
      myCatchCode: null,
    });

    // She hunts with Hal now: they see each other, and Bob sees neither
    const seen = { hal: 0, ana: 0, bob: 0 };
    for (const name of Object.keys(seen) as (keyof typeof seen)[]) {
      seat(name).socket.on('player:position', () => seen[name]++);
    }
    await emit(seat('ana').socket, 'location:update', metersNorth(20));
    await emit(seat('hal').socket, 'location:update', ORIGIN);
    await wait(300);
    expect(seen).toEqual({ hal: 1, ana: 1, bob: 0 });

    // Her old code no longer catches anyone, and doesn't count as wrong
    expect(
      await emit(seat('hal').socket, 'catch:attempt', { code: anaCode }),
    ).toMatchObject({ ok: false, error: { code: 'RUNNER_ALREADY_OUT' } });

    // Right after joining, she has to wait before catching
    expect(
      await emit(seat('ana').socket, 'catch:attempt', { code: bobCode }),
    ).toMatchObject({ ok: false, error: { code: 'NOT_HUNTING_YET' } });

    // Once the wait is over, she catches Bob, the last runner
    const finished = waitFor(seat('bob').socket, 'match:finished');
    const result = await later(JOIN_HUNT_DELAY_SECONDS * 1000, () =>
      emit(seat('ana').socket, 'catch:attempt', { code: bobCode }),
    );
    expect(result).toEqual({
      ok: true,
      data: { runnerId: seat('bob').player.user.id, runnersRemaining: 0 },
    });
    expect(await finished).toMatchObject({ winnerTeam: 'HUNTER' });
  });

  it('5 wrong codes put the hunter out; with no hunter left, runners win', async () => {
    const { match, hunter, runnerSocket, hunterSocket, runnerCode } =
      await startedMatch();
    const wrong = runnerCode === '0000' ? '1111' : '0000';
    const attempt = (code: string) =>
      emit(hunterSocket, 'catch:attempt', { code });

    for (const triesLeft of [4, 3, 2, 1]) {
      expect(await attempt(wrong)).toMatchObject({
        ok: false,
        error: {
          code: 'WRONG_CATCH_CODE',
          message: `Wrong code. ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left before you're out`,
        },
      });
    }

    const eliminated = waitFor(runnerSocket, 'player:eliminated');
    const finished = waitFor(runnerSocket, 'match:finished');
    expect(await attempt(wrong)).toMatchObject({
      ok: false,
      error: { code: 'HUNTER_ELIMINATED' },
    });
    expect(await eliminated).toMatchObject({
      matchId: match.id,
      userId: hunter.user.id,
      team: 'HUNTER',
      reason: 'WRONG_CODES',
    });
    expect(await finished).toMatchObject({ winnerTeam: 'RUNNER' });

    const final = (await hunter.api.get(`/matches/${match.id}`).expect(200))
      .body as MatchDto;
    expect(
      final.players.find((p) => p.userId === hunter.user.id),
    ).toMatchObject({ status: 'ELIMINATED', eliminatedReason: 'WRONG_CODES' });
  });

  it('an eliminated hunter can no longer catch; the others play on', async () => {
    const { match, seat } = await liveMatchWith(['hal', 'eva'], ['ana']);
    const code = await codeOf(seat('ana').socket, match.id);
    const attempt = (name: string, c: string) =>
      emit(seat(name).socket, 'catch:attempt', { code: c });

    // Eva types 5 wrong codes: she's out, but Hal still hunts
    const eliminated = waitFor(seat('hal').socket, 'player:eliminated');
    for (let i = 0; i < 5; i++) {
      await attempt('eva', code === '0000' ? '1111' : '0000');
    }
    expect(await eliminated).toMatchObject({
      userId: seat('eva').player.user.id,
    });
    expect(await attempt('eva', code)).toMatchObject({
      ok: false,
      error: { code: 'NOT_ALIVE' },
    });

    const finished = waitFor(seat('ana').socket, 'match:finished');
    expect(await attempt('hal', code)).toMatchObject({ ok: true });
    expect(await finished).toMatchObject({ winnerTeam: 'HUNTER' });
  });

  it('a player can leave the match: they are out, free to join another, and the rest play on', async () => {
    const { match, seat } = await liveMatchWith(['hal'], ['ana', 'bob']);
    const ana = seat('ana');

    const eliminated = waitFor(seat('hal').socket, 'player:eliminated');
    await ana.player.api.post(`/matches/${match.id}/leave`).expect(204);
    expect(await eliminated).toMatchObject({
      userId: ana.player.user.id,
      reason: 'LEFT_MATCH',
    });

    // She no longer has an open match; the others do.
    const current = await ana.player.api.get('/matches/current').expect(200);
    expect(current.body.match).toBeNull();
    await seat('bob')
      .player.api.get('/matches/current')
      .expect(200)
      .expect((res) => expect(res.body.match?.id).toBe(match.id));

    // Leaving twice changes nothing.
    await ana.player.api.post(`/matches/${match.id}/leave`).expect(204);
  });

  it('the host cannot leave (they end the match), and an outsider cannot either', async () => {
    const { match, seat } = await liveMatchWith(['hal'], ['ana']);

    const res = await seat('hal')
      .player.api.post(`/matches/${match.id}/leave`)
      .expect(409);
    expect(res.body.code).toBe('HOST_CANNOT_LEAVE');

    const stranger = await t.register('stranger');
    await stranger.api.post(`/matches/${match.id}/leave`).expect(403);
  });

  it('the last runner leaving hands the win to the hunters', async () => {
    const { match, seat } = await liveMatchWith(['hal'], ['ana']);

    const finished = waitFor(seat('hal').socket, 'match:finished');
    await seat('ana').player.api.post(`/matches/${match.id}/leave`).expect(204);
    expect(await finished).toMatchObject({ winnerTeam: 'HUNTER' });
  });

  it('leaving the area: a warning, the other team sees you, and coming back clears it', async () => {
    const { match, runner, hunterSocket, runnerSocket } = await startedMatch();
    const away = metersNorth(700); // the area is 500 m

    const warned = waitFor(runnerSocket, 'area:warning');
    const exposed = waitFor(hunterSocket, 'player:exposed');
    await emit(runnerSocket, 'location:update', away);
    expect((await warned).eliminatesAt).not.toBeNull();
    expect(await exposed).toMatchObject({
      matchId: match.id,
      userId: runner.user.id,
      position: expect.objectContaining(away),
    });

    const cleared = waitFor(runnerSocket, 'area:warning');
    const hidden = waitFor(hunterSocket, 'player:exposed');
    await emit(runnerSocket, 'location:update', ORIGIN);
    expect(await cleared).toEqual({ matchId: match.id, eliminatesAt: null });
    expect(await hidden).toMatchObject({ position: null });
  });

  it('not coming back in time puts you out', async () => {
    const { match, runner, runnerSocket } = await startedMatch();

    const eliminated = waitFor(
      runnerSocket,
      'player:eliminated',
      () => true,
      15_000,
    );
    const finished = waitFor(
      runnerSocket,
      'match:finished',
      () => true,
      15_000,
    );
    await emit(runnerSocket, 'location:update', metersNorth(700));

    // The tests give 2 s to come back (AREA_GRACE_SECONDS)
    expect(await eliminated).toMatchObject({
      matchId: match.id,
      userId: runner.user.id,
      team: 'RUNNER',
      reason: 'LEFT_AREA',
    });
    // The only runner is out: the hunters win
    expect(await finished).toMatchObject({ winnerTeam: 'HUNTER' });
  }, 20_000);

  it('the host can end the match; nobody wins', async () => {
    const { match, hunter, runner, runnerSocket } = await startedMatch();

    const forbidden = await runner.api
      .post(`/matches/${match.id}/end`)
      .expect(403);
    expect(forbidden.body.code).toBe('NOT_HOST');

    const finished = waitFor(runnerSocket, 'match:finished');
    const ended = await hunter.api.post(`/matches/${match.id}/end`).expect(200);
    expect(ended.body).toMatchObject({ status: 'FINISHED', winnerTeam: null });
    expect(await finished).toMatchObject({
      matchId: match.id,
      winnerTeam: null,
    });

    await hunter.api.post(`/matches/${match.id}/end`).expect(409);
  });

  it('the host can also end it while the runners are hiding', async () => {
    const host = await t.register('host');
    const runner = await t.register('runner');
    const match = (
      await host.api
        .post('/lobbies', {
          radiusMeters: 500,
          hidingSeconds: 120,
          durationSeconds: 600,
          pingIntervalSeconds: 60,
        })
        .expect(201)
    ).body as MatchDto;
    await runner.api
      .post('/lobbies/join', { joinCode: match.joinCode })
      .expect(200);
    const runnerSocket = await runner.connect();
    await emit(runnerSocket, 'match:subscribe', { matchId: match.id });
    await emit(runnerSocket, 'location:update', ORIGIN);

    const started = await host.api
      .post(`/matches/${match.id}/start`, ORIGIN)
      .expect(200);
    expect((started.body as MatchDto).status).toBe('HIDING');

    await runner.api.post(`/matches/${match.id}/end`).expect(403);
    const ended = await host.api.post(`/matches/${match.id}/end`).expect(200);
    expect(ended.body).toMatchObject({ status: 'FINISHED', winnerTeam: null });
  });

  it('a finished match frees its join code for a new lobby', async () => {
    const { match: old, seat } = await liveMatchWith(['host'], ['runner']);
    const otherHost = await t.register('host');
    const fresh = (await otherHost.api.post('/lobbies', {}).expect(201))
      .body as MatchDto;
    // Codes are random, so force the collision.
    const reuseCode = () =>
      t.query('update matches set join_code = $1 where id = $2', [
        old.joinCode,
        fresh.id,
      ]);

    await expect(reuseCode()).rejects.toThrow(/matches_join_code_uq/);

    await seat('host').player.api.post(`/matches/${old.id}/end`).expect(200);
    await reuseCode();

    const guest = await t.register('guest');
    const joined = await guest.api
      .post('/lobbies/join', { joinCode: old.joinCode })
      .expect(200);
    expect((joined.body as MatchDto).id).toBe(fresh.id);
  });

  it('pings reveal the runners to the hunters, the first as the hunt begins', async () => {
    const { runner, hunterSocket, runnerSocket, match, reveals } =
      await startedMatch(15);

    await vi.waitFor(() => expect(reveals).toHaveLength(1));
    expect(reveals[0]?.zoneRadiusMeters).toBe(0);
    expect(reveals[0]?.runners).toEqual([
      expect.objectContaining({ userId: runner.user.id, ...ORIGIN }),
    ]);

    const hidden = metersNorth(120);
    await emit(runnerSocket, 'location:update', hidden);
    const notice = waitFor(runnerSocket, 'ping:notice', () => true, 25_000);
    await vi.waitFor(() => expect(reveals).toHaveLength(2), {
      timeout: 25_000,
      interval: 200,
    });
    expect(reveals[1]?.runners).toEqual([
      expect.objectContaining({ userId: runner.user.id, ...hidden }),
    ]);
    expect(reveals[1]?.nextPingAt).not.toBeNull();
    await notice;

    // Subscribing again (as after a reconnection) restores the latest ping.
    const snapshot = await emit(hunterSocket, 'match:subscribe', {
      matchId: match.id,
    });
    expect(snapshot.ok && snapshot.data.lastPing?.runners).toHaveLength(1);
  }, 40_000);

  it('with a ping zone, hunters get a circle that holds the runner, never their exact spot', async () => {
    const { runner, runnerSocket, match, hunter, reveals } = await startedMatch(
      15,
      100,
    );

    await vi.waitFor(() => expect(reveals).toHaveLength(1));
    const first = reveals[0];
    expect(first?.zoneRadiusMeters).toBe(100);
    const [center] = first?.runners ?? [];
    expect(center?.userId).toBe(runner.user.id);
    const off = distanceMeters(ORIGIN, center ?? ORIGIN);
    expect(off).toBeGreaterThan(0);
    expect(off).toBeLessThanOrEqual(100 * 0.8 + 0.5);
    expect(center?.accuracy).toBeNull();

    // The runner moves: the zone follows with the same offset.
    const moved = metersNorth(120);
    await emit(runnerSocket, 'location:update', moved);
    await vi.waitFor(() => expect(reveals).toHaveLength(2), {
      timeout: 25_000,
      interval: 200,
    });
    const next = reveals[1]?.runners[0];
    expect((next?.lat ?? 0) - moved.lat).toBeCloseTo(
      (center?.lat ?? 0) - ORIGIN.lat,
      7,
    );
    expect((next?.lng ?? 0) - moved.lng).toBeCloseTo(
      (center?.lng ?? 0) - ORIGIN.lng,
      7,
    );

    // The secret behind the offset never reaches a client.
    const current = await hunter.api.get('/matches/current').expect(200);
    expect(JSON.stringify(current.body)).not.toContain('pingSeed');
    expect(match.pingRadiusMeters).toBe(100);
  }, 40_000);
});
