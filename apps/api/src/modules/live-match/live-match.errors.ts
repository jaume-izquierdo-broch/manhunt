import { HttpStatus } from '@nestjs/common';
import { CATCH_RANGE_METERS, ErrorCode } from '@manhunt/types';
import { AppError } from '../../common/errors/app-error.js';
import {
  describePlayersNotReady,
  type PlayerNotReady,
} from './domain/start-rules.js';

export const LiveMatchErrors = {
  notSubscribed: () =>
    new AppError(
      ErrorCode.NOT_IN_MATCH,
      'Subscribe to the match first (match:subscribe)',
    ),

  notPlaying: () =>
    new AppError(
      ErrorCode.INVALID_MATCH_STATUS,
      'The match is not being played',
      HttpStatus.CONFLICT,
    ),

  notHuntingPhase: () =>
    new AppError(
      ErrorCode.INVALID_MATCH_STATUS,
      'Catches are only allowed during the hunt',
      HttpStatus.CONFLICT,
    ),

  youAreCaught: () =>
    new AppError(
      ErrorCode.NOT_ALIVE,
      'You have already been caught',
      HttpStatus.CONFLICT,
    ),

  notHunter: () =>
    new AppError(
      ErrorCode.NOT_A_HUNTER,
      'Only hunters can catch',
      HttpStatus.FORBIDDEN,
    ),

  notRunner: () =>
    new AppError(
      ErrorCode.NOT_A_RUNNER,
      'That player is not a runner',
      HttpStatus.NOT_FOUND,
    ),

  runnerAlreadyCaught: () =>
    new AppError(
      ErrorCode.NOT_ALIVE,
      'That runner has already been caught',
      HttpStatus.CONFLICT,
    ),

  tooFar: () =>
    new AppError(
      ErrorCode.TOO_FAR,
      `Get within ${CATCH_RANGE_METERS} m of them first`,
      HttpStatus.CONFLICT,
    ),

  wrongCatchCode: (attemptsLeft: number) =>
    new AppError(
      ErrorCode.WRONG_CATCH_CODE,
      attemptsLeft > 0
        ? `Wrong code. ${attemptsLeft} ${attemptsLeft === 1 ? 'try' : 'tries'} left`
        : 'Wrong code. Wait a minute before trying again',
      HttpStatus.CONFLICT,
      { attemptsLeft },
    ),

  tooManyWrongCodes: () =>
    new AppError(
      ErrorCode.TOO_MANY_ATTEMPTS,
      'Too many wrong codes. Wait a minute before trying again',
      HttpStatus.TOO_MANY_REQUESTS,
    ),

  // Starting the match

  teamsUnbalanced: () =>
    new AppError(
      ErrorCode.TEAMS_UNBALANCED,
      'You need at least one hunter and one runner',
      HttpStatus.CONFLICT,
    ),

  playersNotReady: (players: PlayerNotReady[]) =>
    new AppError(
      ErrorCode.PLAYERS_NOT_READY,
      `Not everyone is in the play area: ${describePlayersNotReady(players)}`,
      HttpStatus.CONFLICT,
      { players },
    ),

  hostLocationInaccurate: () =>
    new AppError(
      ErrorCode.LOCATION_INACCURATE,
      'Your location is not precise enough yet. Wait a moment, ideally outdoors.',
      HttpStatus.CONFLICT,
    ),
};
