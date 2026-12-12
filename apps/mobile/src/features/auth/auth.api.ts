import type {
  AuthResponse,
  LoginInput,
  RegisterInput,
  ResendCodeInput,
  UserDto,
  VerificationPending,
  VerifyEmailInput,
} from '@manhunt/types';
import { api } from '@/lib/http/api-client';

export const authApi = {
  register: (input: RegisterInput) =>
    api.post<VerificationPending>('/auth/register', input, { auth: false }),

  verifyEmail: (input: VerifyEmailInput) =>
    api.post<AuthResponse>('/auth/verify-email', input, { auth: false }),

  resendCode: (input: ResendCodeInput) =>
    api.post<VerificationPending>('/auth/resend-code', input, { auth: false }),

  login: (input: LoginInput) =>
    api.post<AuthResponse>('/auth/login', input, { auth: false }),

  me: () => api.get<UserDto>('/auth/me'),

  logout: (token: string) =>
    api.post<void>('/auth/logout', undefined, { token, timeoutMs: 5_000 }),
};
