// Who is ready to start, from the lobby locations the server sends. Pure functions.
import {
  type LobbyReadiness,
  lobbyReadiness,
  type MatchDto,
  type PlayerDto,
} from '@manhunt/types';

/** A guest is ready only next to a host whose location is recent too. */
export function readinessOf(
  match: MatchDto,
  player: PlayerDto,
  now: number,
): LobbyReadiness {
  const at = new Date(now);
  if (player.userId !== match.hostId) {
    const host = match.players.find((p) => p.userId === match.hostId);
    if (lobbyReadiness(host?.lobbyLocation ?? null, at) !== 'ready') {
      return 'noLocation';
    }
  }
  return lobbyReadiness(player.lobbyLocation, at);
}

export interface PlayerNotReady {
  player: PlayerDto;
  readiness: Exclude<LobbyReadiness, 'ready'>;
}

export function playersNotReady(
  match: MatchDto,
  now: number,
): PlayerNotReady[] {
  return match.players.flatMap((player) => {
    const readiness = readinessOf(match, player, now);
    return readiness === 'ready' ? [] : [{ player, readiness }];
  });
}
