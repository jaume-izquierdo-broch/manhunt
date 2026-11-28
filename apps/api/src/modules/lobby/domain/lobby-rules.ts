// Pure lobby rules: no database or network access.
import {
  JOIN_CODE_ALPHABET,
  JOIN_CODE_LENGTH,
  LOBBY_LOCATION,
  MatchStatus,
  type PositionDto,
} from '@manhunt/types';
import { randomInt } from 'node:crypto';
import { distanceMeters } from '../../../common/geo/geo.js';
import type { MatchRow } from '../../../infrastructure/database/schema.js';
import { MatchErrors } from '../../matches/matches.errors.js';
import { LobbyErrors } from '../lobby.errors.js';

/** A random join code from the unambiguous alphabet. */
export function generateJoinCode(): string {
  let code = '';
  for (let i = 0; i < JOIN_CODE_LENGTH; i++) {
    code += JOIN_CODE_ALPHABET[randomInt(JOIN_CODE_ALPHABET.length)];
  }
  return code;
}

/** Throws unless the user is the host and the match is still in the lobby. */
export function assertHostInLobby(match: MatchRow, userId: string): void {
  if (match.hostId !== userId) throw LobbyErrors.notHost();
  assertInLobby(match);
}

export function assertInLobby(
  match: MatchRow,
  message = 'The match has already started',
): void {
  if (match.status !== MatchStatus.LOBBY) {
    throw MatchErrors.invalidStatus(message);
  }
}

/** Well before it would look stale, with room for a late report. */
const REFRESH_AFTER_MS = LOBBY_LOCATION.staleAfterMs / 3;
const MOVED_METERS = 20;

/**
 * Whether a new lobby location is worth broadcasting, compared with the one
 * everyone last received (`shown`), not with the previous report: the first
 * one, a move that may change who is in range, or often enough that it never
 * looks stale.
 */
export function shouldPublishLobbyLocation(
  shown: PositionDto | null,
  next: PositionDto,
): boolean {
  if (!shown) return true;
  if (Date.parse(next.at) - Date.parse(shown.at) >= REFRESH_AFTER_MS) {
    return true;
  }
  return distanceMeters(shown, next) >= MOVED_METERS;
}
