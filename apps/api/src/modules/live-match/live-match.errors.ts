import { HttpStatus } from '@nestjs/common';
import { ErrorCode, MAX_WRONG_CODES } from '@manhunt/types';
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

  youAreOut: () =>
    new AppError(
      ErrorCode.NOT_ALIVE,
      'You are no longer playing this match',
      HttpStatus.CONFLICT,
    ),

  notHunter: () =>
    new AppError(
      ErrorCode.NOT_A_HUNTER,
      'Only hunters can catch',
      HttpStatus.FORBIDDEN,
    ),

  notHuntingYet: (secondsLeft: number) =>
    new AppError(
      ErrorCode.NOT_HUNTING_YET,
      `You just joined the hunters: you can catch in ${secondsLeft} s`,
      HttpStatus.CONFLICT,
      { secondsLeft },
    ),

  runnerAlreadyOut: () =>
    new AppError(
      ErrorCode.RUNNER_ALREADY_OUT,
      "That player isn't a runner any more",
      HttpStatus.CONFLICT,
    ),

  wrongCatchCode: (triesLeft: number) =>
    new AppError(
      ErrorCode.WRONG_CATCH_CODE,
      `Wrong code. ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left before you're out`,
      HttpStatus.CONFLICT,
      { triesLeft },
    ),

  hunterEliminated: () =>
    new AppError(
      ErrorCode.HUNTER_ELIMINATED,
      `Wrong code. That's ${MAX_WRONG_CODES} wrong codes: you're out of the match`,
      HttpStatus.CONFLICT,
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
      `Not everyone is next to the host: ${describePlayersNotReady(players)}`,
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
