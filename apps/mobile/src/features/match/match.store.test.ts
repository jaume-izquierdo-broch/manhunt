import type { MatchDto, MatchSnapshot, PlayerDto } from '@manhunt/types';
import { useMatch } from './match.store';

const player = (
  userId: string,
  team: PlayerDto['team'],
  extra: Partial<PlayerDto> = {},
): PlayerDto => ({
  userId,
  username: userId,
  team,
  status: 'ALIVE',
  caughtBy: null,
  caughtAt: null,
  eliminatedReason: null,
  eliminatedAt: null,
  lobbyLocation: null,
  ...extra,
});

const baseMatch: MatchDto = {
  id: 'm1',
  joinCode: 'ABC234',
  hostId: 'hunter',
  status: 'ACTIVE',
  radiusMeters: 400,
  playArea: { lat: 41.387, lng: 2.17, radiusMeters: 400 },
  hidingSeconds: 60,
  durationSeconds: 600,
  pingIntervalSeconds: 60,
  pingRadiusMeters: 0,
  winnerTeam: null,
  createdAt: '2026-01-01T10:00:00.000Z',
  startedAt: '2026-01-01T10:00:00.000Z',
  hidingEndsAt: '2026-01-01T10:01:00.000Z',
  endsAt: '2026-01-01T10:11:00.000Z',
  endedAt: null,
  players: [
    player('hunter', 'HUNTER'),
    player('runner1', 'RUNNER'),
    player('runner2', 'RUNNER'),
  ],
};

const snapshot = (overrides: Partial<MatchSnapshot> = {}): MatchSnapshot => ({
  match: baseMatch,
  me: { userId: 'runner1', team: 'RUNNER', status: 'ALIVE' },
  teammates: [
    {
      userId: 'runner2',
      lat: 1,
      lng: 2,
      accuracy: null,
      at: '2026-01-01T10:02:00.000Z',
    },
  ],
  lastPing: null,
  myCatchCode: '0427',
  outsideUntil: null,
  exposed: [],
  nextPingAt: '2026-01-01T10:02:00.000Z',
  serverTime: '2026-01-01T10:01:30.000Z',
  ...overrides,
});

/** The store after receiving the snapshot (seen by runner1). */
function loaded(overrides?: Partial<MatchSnapshot>) {
  const store = useMatch.getState();
  store.reset();
  store.loadSnapshot(
    snapshot(overrides),
    Date.parse('2026-01-01T10:01:28.000Z'),
  );
  return useMatch.getState();
}

const state = () => useMatch.getState();

describe('live match store', () => {
  it('loadSnapshot: loads the match, teammates and clock offset', () => {
    loaded();
    expect(state().match?.id).toBe('m1');
    expect(state().me?.team).toBe('RUNNER');
    expect(Object.keys(state().teammates)).toEqual(['runner2']);
    expect(state().clockOffsetMs).toBe(2000);
  });

  it('a new snapshot clears the previous error', () => {
    const store = loaded();
    store.failed('Match not found');
    expect(state().error).toBe('Match not found');
    loaded();
    expect(state().error).toBeNull();
  });

  it('teammateMoved: stores teammates but ignores my own position', () => {
    const store = loaded();
    const position = {
      userId: 'runner2',
      lat: 5,
      lng: 6,
      accuracy: 3,
      at: 'x',
    };
    store.teammateMoved(position);
    expect(state().teammates.runner2).toEqual(position);

    store.teammateMoved({ ...position, userId: 'runner1' });
    expect(state().teammates.runner1).toBeUndefined();
  });

  it('updateMatch: recomputes my team and clears teammates when it changes', () => {
    loaded().updateMatch({
      ...baseMatch,
      players: baseMatch.players.map((p) =>
        p.userId === 'runner1' ? { ...p, team: 'HUNTER' as const } : p,
      ),
    });
    expect(state().me?.team).toBe('HUNTER');
    expect(state().teammates).toEqual({});
  });

  it('updateMatch: marks the match closed when I am no longer in it', () => {
    loaded().updateMatch({
      ...baseMatch,
      players: baseMatch.players.filter((p) => p.userId !== 'runner1'),
    });
    expect(state().closed).toBe(true);
  });

  it('updateMatch for another match is ignored', () => {
    loaded().updateMatch({ ...baseMatch, id: 'another' });
    expect(state().match?.id).toBe('m1');
  });

  it('playerCaught: I join the hunters, and leave behind what I knew as a runner', () => {
    const caught = {
      matchId: 'm1',
      runnerId: 'runner1',
      hunterId: 'hunter',
      at: 'T',
      runnersRemaining: 1,
    };
    loaded({ outsideUntil: 'T2' }).playerCaught(caught);
    expect(state().me).toMatchObject({ team: 'HUNTER', status: 'ALIVE' });
    expect(
      state().match?.players.find((p) => p.userId === 'runner1'),
    ).toMatchObject({ team: 'HUNTER', status: 'ALIVE', caughtBy: 'hunter' });
    expect(state()).toMatchObject({
      teammates: {},
      myCatchCode: null,
      outsideUntil: null,
      lastCatch: caught,
    });
  });

  it('playerCaught of someone else: they join the hunters, I play on', () => {
    loaded().playerCaught({
      matchId: 'm1',
      runnerId: 'runner2',
      hunterId: 'hunter',
      at: 'T',
      runnersRemaining: 1,
    });
    expect(
      state().match?.players.find((p) => p.userId === 'runner2'),
    ).toMatchObject({ team: 'HUNTER', caughtBy: 'hunter' });
    expect(state().me).toMatchObject({ team: 'RUNNER', status: 'ALIVE' });
    expect(state().myCatchCode).toBe('0427');
  });

  it('pings: hunters keep the latest ping; runners, when they were spotted', () => {
    const store = loaded();
    const ping = {
      matchId: 'm1',
      at: 'T1',
      runners: [],
      zoneRadiusMeters: 0,
      nextPingAt: 'T2',
    };
    store.pingRevealed(ping);
    expect(state().lastPing).toEqual(ping);

    store.spottedByHunters({ matchId: 'm1', at: 'T3', nextPingAt: 'T4' });
    expect(state().lastSpottedAt).toBe('T3');
  });

  it('matchFinished: ends the match with the winner', () => {
    loaded().matchFinished({
      matchId: 'm1',
      winnerTeam: 'HUNTER',
      endedAt: 'T',
    });
    expect(state().match).toMatchObject({
      status: 'FINISHED',
      winnerTeam: 'HUNTER',
      endedAt: 'T',
    });
  });

  it('areaWarned: outside the area until a deadline, then back', () => {
    loaded().areaWarned({ matchId: 'm1', eliminatesAt: 'T' });
    expect(state().outsideUntil).toBe('T');
    state().areaWarned({ matchId: 'm1', eliminatesAt: null });
    expect(state().outsideUntil).toBeNull();
  });

  it('playerExposed: someone of the other team outside the area, until they are back', () => {
    const position = { userId: 'hunter', lat: 1, lng: 2, accuracy: 5, at: 'T' };
    loaded().playerExposed({ matchId: 'm1', userId: 'hunter', position });
    expect(state().exposed).toEqual({ hunter: position });
    state().playerExposed({ matchId: 'm1', userId: 'hunter', position: null });
    expect(state().exposed).toEqual({});
  });

  it('playerEliminated: they are out, and why', () => {
    loaded().playerEliminated({
      matchId: 'm1',
      userId: 'hunter',
      team: 'HUNTER',
      reason: 'WRONG_CODES',
      at: 'T',
    });
    expect(
      state().match?.players.find((p) => p.userId === 'hunter'),
    ).toMatchObject({ status: 'ELIMINATED', eliminatedReason: 'WRONG_CODES' });
    expect(state().lastElimination?.userId).toBe('hunter');
  });

  it('once I am out, I see nothing of the match', () => {
    loaded({ outsideUntil: 'T' }).playerEliminated({
      matchId: 'm1',
      userId: 'runner1',
      team: 'RUNNER',
      reason: 'LEFT_AREA',
      at: 'T',
    });
    expect(state()).toMatchObject({
      me: { status: 'ELIMINATED' },
      teammates: {},
      exposed: {},
      lastPing: null,
      myCatchCode: null,
      outsideUntil: null,
    });
  });

  it('keeps my catch code until I am caught', () => {
    expect(loaded().myCatchCode).toBe('0427');
    state().playerCaught({
      matchId: 'm1',
      runnerId: 'runner1',
      hunterId: 'hunter',
      at: 'T',
      runnersRemaining: 1,
    });
    expect(state().myCatchCode).toBeNull();
  });

  it('matchFinished without a winner: the host ended it', () => {
    loaded().matchFinished({ matchId: 'm1', winnerTeam: null, endedAt: 'T' });
    expect(state().match).toMatchObject({
      status: 'FINISHED',
      winnerTeam: null,
    });
  });

  it('matchClosed', () => {
    loaded().matchClosed();
    expect(state().closed).toBe(true);
  });

  it('reset empties everything', () => {
    loaded().reset();
    expect(state()).toMatchObject({ match: null, me: null, teammates: {} });
  });
});
