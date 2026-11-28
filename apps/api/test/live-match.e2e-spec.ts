import type { MatchDto, PingRevealPayload } from '@manhunt/types';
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
  async function startedMatch(pingIntervalSeconds = 60): Promise<Setup> {
    const hunter = await t.register('hunter');
    const runner = await t.register('runner');
    const match = (
      await hunter.api
        .post('/lobbies', {
          radiusMeters: 500,
          hidingSeconds: 0,
          durationSeconds: 600,
          pingIntervalSeconds,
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

    const snapshot = await emit(runnerSocket, 'match:subscribe', {
      matchId: match.id,
    });
    const runnerCode = snapshot.ok ? snapshot.data.myCatchCode : null;
    if (!runnerCode) throw new Error('The runner got no catch code');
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
    await new Promise((r) => setTimeout(r, 300));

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

  it('live positions only reach teammates', async () => {
    const { hunterSocket, runnerSocket } = await startedMatch();
    let runnerSawHunter = false;
    runnerSocket.on('player:position', () => (runnerSawHunter = true));

    const ack = await emit(hunterSocket, 'location:update', {
      ...ORIGIN,
      accuracy: 5,
    });
    expect(ack.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 300));
    expect(runnerSawHunter).toBe(false);
  });

  it('validates catch attempts', async () => {
    const { runner, hunterSocket, runnerSocket, runnerCode } =
      await startedMatch();
    const attempt = (
      socket: ClientSocket,
      code = runnerCode,
      runnerId = runner.user.id,
    ) => emit(socket, 'catch:attempt', { runnerId, code });

    // Runners cannot catch
    expect(await attempt(runnerSocket)).toMatchObject({
      ok: false,
      error: { code: 'NOT_A_HUNTER' },
    });

    // Invalid payloads
    for (const bad of [
      attempt(hunterSocket, '12a4'),
      attempt(hunterSocket, runnerCode, 'not-a-uuid'),
    ]) {
      expect(await bad).toMatchObject({
        ok: false,
        error: { code: 'VALIDATION_ERROR' },
      });
    }
  });

  it('only the runner sees their code', async () => {
    const { match, hunterSocket, runnerCode } = await startedMatch();
    expect(runnerCode).toMatch(/^\d{4}$/);
    const hunterView = await emit(hunterSocket, 'match:subscribe', {
      matchId: match.id,
    });
    expect(hunterView.ok && hunterView.data.myCatchCode).toBeNull();
  });

  it('"Catch" works from anywhere and alerts the runner once', async () => {
    const { match, hunter, runner, hunterSocket, runnerSocket } =
      await startedMatch();
    const start = () =>
      emit(hunterSocket, 'catch:start', { runnerId: runner.user.id });

    // Far away (~200 m): it still works, so it says nothing about where they are
    await emit(hunterSocket, 'location:update', ORIGIN);
    await emit(runnerSocket, 'location:update', metersNorth(200));
    const requests: unknown[] = [];
    runnerSocket.on('catch:requested', (r) => requests.push(r));

    const first = await start();
    expect(first).toMatchObject({ ok: true });
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toMatchObject({
      matchId: match.id,
      hunterId: hunter.user.id,
    });

    // Tapping again within the minute: the same request, not a new alert
    const again = await start();
    expect(again).toEqual(first);
    await vi.waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]).toEqual(requests[0]);
  });

  it('giving up on a catch hides the code, and the next one alerts again', async () => {
    const { match, hunter, runner, hunterSocket, runnerSocket } =
      await startedMatch();
    const start = () =>
      emit(hunterSocket, 'catch:start', { runnerId: runner.user.id });

    const first = await start();
    const cancelled = waitFor(runnerSocket, 'catch:cancelled');
    expect(
      await emit(hunterSocket, 'catch:cancel', { runnerId: runner.user.id }),
    ).toEqual({ ok: true, data: null });
    expect(await cancelled).toEqual({
      matchId: match.id,
      hunterId: hunter.user.id,
    });

    // A new request, not the old one
    const second = await start();
    expect(second.ok && second.data.expiresAt).not.toBe(
      first.ok && first.data.expiresAt,
    );
  });

  it('an eliminated hunter can no longer catch; the others play on', async () => {
    const host = await t.register('host');
    const eva = await t.register('eva');
    const runner = await t.register('runner');
    const match = (
      await host.api
        .post('/lobbies', { hidingSeconds: 0, durationSeconds: 600 })
        .expect(201)
    ).body as MatchDto;
    for (const p of [eva, runner]) {
      await p.api
        .post('/lobbies/join', { joinCode: match.joinCode })
        .expect(200);
    }
    await host.api
      .patch(`/lobbies/${match.id}/players/${eva.user.id}`, { team: 'HUNTER' })
      .expect(200);
    const hostSocket = await host.connect();
    const evaSocket = await eva.connect();
    const runnerSocket = await runner.connect();
    for (const socket of [hostSocket, evaSocket, runnerSocket]) {
      await emit(socket, 'match:subscribe', { matchId: match.id });
    }
    await emit(evaSocket, 'location:update', ORIGIN);
    await emit(runnerSocket, 'location:update', ORIGIN);
    const active = waitFor(
      runnerSocket,
      'match:updated',
      (m) => m.status === 'ACTIVE',
    );
    await host.api.post(`/matches/${match.id}/start`, ORIGIN).expect(200);
    await active;
    const snapshot = await emit(runnerSocket, 'match:subscribe', {
      matchId: match.id,
    });
    const code = snapshot.ok ? snapshot.data.myCatchCode : null;
    if (!code) throw new Error('The runner got no catch code');
    const attempt = (socket: ClientSocket, c: string) =>
      emit(socket, 'catch:attempt', { runnerId: runner.user.id, code: c });

    // Eva types 5 wrong codes: she's out, but the host still hunts
    const eliminated = waitFor(hostSocket, 'player:eliminated');
    for (let i = 0; i < 5; i++)
      await attempt(evaSocket, code === '0000' ? '1111' : '0000');
    expect(await eliminated).toMatchObject({
      hunterId: eva.user.id,
      huntersRemaining: 1,
    });
    expect(await attempt(evaSocket, code)).toMatchObject({
      ok: false,
      error: { code: 'NOT_ALIVE' },
    });

    const finished = waitFor(runnerSocket, 'match:finished');
    expect(await attempt(hostSocket, code)).toMatchObject({ ok: true });
    expect(await finished).toMatchObject({ winnerTeam: 'HUNTER' });
  });

  it('5 wrong codes put the hunter out; with no hunter left, runners win', async () => {
    const { match, hunter, runner, hunterSocket, runnerSocket, runnerCode } =
      await startedMatch();
    const wrong = runnerCode === '0000' ? '1111' : '0000';
    const attempt = (code: string) =>
      emit(hunterSocket, 'catch:attempt', { runnerId: runner.user.id, code });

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
      hunterId: hunter.user.id,
      huntersRemaining: 0,
    });
    expect(await finished).toMatchObject({ winnerTeam: 'RUNNER' });

    const final = (await hunter.api.get(`/matches/${match.id}`).expect(200))
      .body as MatchDto;
    expect(final.players.find((p) => p.userId === hunter.user.id)?.status).toBe(
      'ELIMINATED',
    );
  });

  it('catching the last runner with their code makes the hunters win', async () => {
    const { match, hunter, runner, hunterSocket, runnerSocket, runnerCode } =
      await startedMatch();

    const caught = waitFor(runnerSocket, 'player:caught');
    const finished = waitFor(runnerSocket, 'match:finished');
    const result = await emit(hunterSocket, 'catch:attempt', {
      runnerId: runner.user.id,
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
      status: 'CAUGHT',
      caughtBy: hunter.user.id,
    });

    // The caught runner can no longer report positions, and nobody has an open match.
    expect(await emit(runnerSocket, 'location:update', ORIGIN)).toMatchObject({
      ok: false,
    });
    await runner.api.get('/matches/current').expect(200, { match: null });
  });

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

  it('pings reveal the runners to the hunters, the first as the hunt begins', async () => {
    const { runner, hunterSocket, runnerSocket, match, reveals } =
      await startedMatch(15);

    await vi.waitFor(() => expect(reveals).toHaveLength(1));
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
});
