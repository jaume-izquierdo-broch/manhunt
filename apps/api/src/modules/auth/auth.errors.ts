import { HttpStatus } from '@nestjs/common';
import {
  ErrorCode,
  type VerificationPending,
  type WrongCodeDetails,
} from '@manhunt/types';
import { AppError } from '../../common/errors/app-error.js';

export const AuthErrors = {
  usernameTaken: () =>
    new AppError(
      ErrorCode.USERNAME_TAKEN,
      'That username is already taken',
      HttpStatus.CONFLICT,
    ),

  emailTaken: () =>
    new AppError(
      ErrorCode.EMAIL_TAKEN,
      'An account with that email already exists',
      HttpStatus.CONFLICT,
    ),

  invalidCredentials: () =>
    new AppError(
      ErrorCode.INVALID_CREDENTIALS,
      'Incorrect username/email or password',
      HttpStatus.UNAUTHORIZED,
    ),

  /** The password was right, but the email isn't verified yet. */
  emailNotVerified: (details: VerificationPending) =>
    new AppError(
      ErrorCode.EMAIL_NOT_VERIFIED,
      'Verify your email to log in. We sent you a code.',
      HttpStatus.FORBIDDEN,
      details,
    ),

  wrongVerificationCode: ({ attemptsLeft }: WrongCodeDetails) =>
    new AppError(
      ErrorCode.WRONG_VERIFICATION_CODE,
      `Wrong code. ${attemptsLeft} ${attemptsLeft === 1 ? 'try' : 'tries'} left.`,
      HttpStatus.BAD_REQUEST,
      { attemptsLeft } satisfies WrongCodeDetails,
    ),

  verificationCodeExpired: () =>
    new AppError(
      ErrorCode.VERIFICATION_CODE_EXPIRED,
      'This code has expired. Ask for a new one.',
      HttpStatus.BAD_REQUEST,
    ),

  resetTokenExpired: () =>
    new AppError(
      ErrorCode.RESET_TOKEN_EXPIRED,
      'This reset has expired. Ask for a new code.',
      HttpStatus.BAD_REQUEST,
    ),

  /** Same shape as a validation error, so the form shows it under the field. */
  weakPassword: (message: string) =>
    new AppError(
      ErrorCode.VALIDATION_ERROR,
      'Invalid data',
      HttpStatus.BAD_REQUEST,
      [{ path: 'password', message }],
    ),

  unauthorized: (message = 'Missing or invalid token') =>
    new AppError(ErrorCode.UNAUTHORIZED, message, HttpStatus.UNAUTHORIZED),
};
