import type { MatchDto } from '@manhunt/types';
import { makeMatch, player } from '@/test-utils/fixtures';
import {
  aliveRunners,
  catchesBy,
  hasBalancedTeams,
  isLive,
  playerName,
  startedAsRunners,
} from './players';

const match: MatchDto = makeMatch({
  players: [
    player('hunter', 'HUNTER'),
    player('runner1', 'RUNNER'),
    // Caught: a hunter now
    player('runner2', 'HUNTER', {
      caughtBy: 'hunter',
      caughtAt: '2026-01-01T10:00:00.000Z',
    }),
  ],
});

describe('player rules', () => {
  it('aliveRunners leaves out caught runners', () => {
    expect(aliveRunners(match).map((p) => p.userId)).toEqual(['runner1']);
  });

  it('startedAsRunners counts the caught ones too', () => {
    expect(startedAsRunners(match).map((p) => p.userId)).toEqual([
      'runner1',
      'runner2',
    ]);
  });

  it('catchesBy counts who a player caught', () => {
    expect(catchesBy(match, 'hunter')).toBe(1);
    expect(catchesBy(match, 'runner1')).toBe(0);
  });

  it('hasBalancedTeams needs a hunter and a runner', () => {
    expect(hasBalancedTeams(match)).toBe(true);
    expect(hasBalancedTeams(makeMatch())).toBe(false);
  });

  it('playerName falls back to "Someone"', () => {
    expect(playerName(match, 'runner1')).toBe('runner1');
    expect(playerName(match, 'nobody')).toBe('Someone');
  });

  it('isLive: only while hiding or hunting', () => {
    expect(isLive('HIDING')).toBe(true);
    expect(isLive('ACTIVE')).toBe(true);
    expect(isLive('LOBBY')).toBe(false);
    expect(isLive(undefined)).toBe(false);
  });
});
