import type {
  AuthResponse,
  ForgotPasswordInput,
  ResetCodeVerified,
  ResetPasswordInput,
  VerifyResetCodeInput,
  LoginInput,
  RegisterInput,
  ResendCodeInput,
  UpdateMeInput,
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

  forgotPassword: (input: ForgotPasswordInput) =>
    api.post<VerificationPending>('/auth/forgot-password', input, {
      auth: false,
    }),

  verifyResetCode: (input: VerifyResetCodeInput) =>
    api.post<ResetCodeVerified>('/auth/verify-reset-code', input, {
      auth: false,
    }),

  resetPassword: (input: ResetPasswordInput) =>
    api.post<void>('/auth/reset-password', input, { auth: false }),

  me: () => api.get<UserDto>('/auth/me'),

  updateMe: (input: UpdateMeInput) => api.patch<UserDto>('/auth/me', input),

  logout: (token: string) =>
    api.post<void>('/auth/logout', undefined, { token, timeoutMs: 5_000 }),
};
