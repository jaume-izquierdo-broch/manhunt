import { z } from 'zod';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MIN_SCORE,
  checkPassword,
  weakPasswordMessage,
} from './password.js';

/** Bump it when the privacy policy or terms change: each user's accepted version is stored. */
export const TERMS_VERSION = '2026-11';

const EMAIL_MAX_LENGTH = 254;

const usernameSchema = z
  .string()
  .trim()
  .min(3, 'At least 3 characters')
  .max(30, 'At most 30 characters')
  .regex(/^[a-zA-Z0-9_]+$/, 'Only letters, numbers and _');

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(EMAIL_MAX_LENGTH, 'Email is too long')
  .pipe(z.email('Invalid email'));

const registerPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `At least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `At most ${PASSWORD_MAX_LENGTH} characters`);

/**
 * Body of `POST /auth/register`. Besides its length, the password must not be
 * too easy to guess (see `checkPassword`), counting the username and email.
 */
export const registerSchema = z
  .object({
    username: usernameSchema,
    email: emailSchema,
    password: registerPasswordSchema,
    acceptTerms: z.literal(true, {
      error: 'You must accept the privacy policy and terms of use',
    }),
  })
  .superRefine((v, ctx) => {
    const check = checkPassword(v.password, [v.username, v.email]);
    if (check.score < PASSWORD_MIN_SCORE) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: weakPasswordMessage(check),
      });
    }
  });
export type RegisterInput = z.infer<typeof registerSchema>;

// Login doesn't apply the sign-up rules (they may change)
const identifierSchema = z
  .string()
  .trim()
  .min(1, 'Enter your username or email')
  .max(EMAIL_MAX_LENGTH, 'Too long');

const loginPasswordSchema = z
  .string()
  .min(1, 'Enter your password')
  .max(PASSWORD_MAX_LENGTH, `At most ${PASSWORD_MAX_LENGTH} characters`);

/** Body of `POST /auth/login` */
export const loginSchema = z.object({
  identifier: identifierSchema,
  password: loginPasswordSchema,
});
export type LoginInput = z.infer<typeof loginSchema>;

/** Digits in the email verification code. */
export const VERIFICATION_CODE_LENGTH = 6;

/** Body of `POST /auth/verify-email`: the code sent to that email. */
export const verifyEmailSchema = z.object({
  email: emailSchema,
  code: z
    .string()
    .trim()
    .regex(
      new RegExp(`^\\d{${VERIFICATION_CODE_LENGTH}}$`),
      `Enter the ${VERIFICATION_CODE_LENGTH} digits`,
    ),
});
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

/** Body of `POST /auth/forgot-password`: where to send the reset code. */
export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

/** Body of `POST /auth/verify-reset-code`: the code sent to reset the password. */
export const verifyResetCodeSchema = verifyEmailSchema;
export type VerifyResetCodeInput = VerifyEmailInput;

/** The right reset code: a one-time token to set the new password with. */
export interface ResetCodeVerified {
  resetToken: string;
}

/**
 * Body of `POST /auth/reset-password`. The password follows the sign-up rules;
 * the server also checks it against the account's username and email.
 */
export const resetPasswordSchema = z.object({
  resetToken: z.string().min(1).max(200),
  password: registerPasswordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** Body of `POST /auth/resend-code`. */
export const resendCodeSchema = z.object({ email: emailSchema });
export type ResendCodeInput = z.infer<typeof resendCodeSchema>;

/**
 * After signing up, or asking for a new code: the account waits for its email
 * to be verified. Also the `details` of an `EMAIL_NOT_VERIFIED` login error.
 */
export interface VerificationPending {
  email: string;
  /** Until another code can be sent. */
  resendAfterSeconds: number;
}

/** `details` of a `WRONG_VERIFICATION_CODE` error. */
export interface WrongCodeDetails {
  attemptsLeft: number;
}

export interface UserDto {
  id: string;
  username: string;
  email: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: UserDto;
}
