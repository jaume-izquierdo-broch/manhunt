import { z } from 'zod';

export const TERMS_VERSION = '2026-11';

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'At least 3 characters')
  .max(30, 'At most 30 characters')
  .regex(/^[a-zA-Z0-9_]+$/, 'Only letters, numbers and _');

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long')
  .pipe(z.email('Invalid email'));

export const passwordSchema = z
  .string()
  .min(8, 'At least 8 characters')
  .max(128, 'At most 128 characters');

/** Body of `POST /auth/register`*/
export const registerSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  acceptTerms: z.literal(true, {
    error: 'You must accept the privacy policy and terms of use',
  }),
});
export type RegisterInput = z.infer<typeof registerSchema>;

/** Body of `POST /auth/login`*/
export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Enter your username or email')
    .max(254, 'Too long'),
  password: z.string().min(1, 'Enter your password').max(128, 'Too long'),
});
export type LoginInput = z.infer<typeof loginSchema>;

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
