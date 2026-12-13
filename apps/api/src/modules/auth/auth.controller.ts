import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import {
  type AuthResponse,
  type ForgotPasswordInput,
  forgotPasswordSchema,
  type ResetCodeVerified,
  type ResetPasswordInput,
  resetPasswordSchema,
  type VerifyResetCodeInput,
  verifyResetCodeSchema,
  type LoginInput,
  loginSchema,
  type RegisterInput,
  registerSchema,
  type ResendCodeInput,
  resendCodeSchema,
  type UpdateMeInput,
  updateMeSchema,
  type UserDto,
  type VerificationPending,
  type VerifyEmailInput,
  verifyEmailSchema,
} from '@manhunt/types';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe.js';
import { AuthService } from './auth.service.js';
import type { AuthUser } from './auth.types.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
  ): Promise<VerificationPending> {
    return this.auth.register(body);
  }

  @Public()
  @Post('verify-email')
  @HttpCode(200)
  verifyEmail(
    @Body(new ZodValidationPipe(verifyEmailSchema)) body: VerifyEmailInput,
  ): Promise<AuthResponse> {
    return this.auth.verifyEmail(body);
  }

  @Public()
  @Post('resend-code')
  @HttpCode(200)
  resendCode(
    @Body(new ZodValidationPipe(resendCodeSchema)) body: ResendCodeInput,
  ): Promise<VerificationPending> {
    return this.auth.resendCode(body);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
  ): Promise<AuthResponse> {
    return this.auth.login(body);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema))
    body: ForgotPasswordInput,
  ): Promise<VerificationPending> {
    return this.auth.forgotPassword(body);
  }

  @Public()
  @Post('verify-reset-code')
  @HttpCode(200)
  verifyResetCode(
    @Body(new ZodValidationPipe(verifyResetCodeSchema))
    body: VerifyResetCodeInput,
  ): Promise<ResetCodeVerified> {
    return this.auth.verifyResetCode(body);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(204)
  resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordInput,
  ): Promise<void> {
    return this.auth.resetPassword(body);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<UserDto> {
    return this.auth.me(user.userId);
  }

  @Patch('me')
  updateMe(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updateMeSchema)) body: UpdateMeInput,
  ): Promise<UserDto> {
    return this.auth.updateMe(user.userId, body);
  }

  @Post('logout')
  @HttpCode(204)
  logout(@CurrentUser() user: AuthUser): Promise<void> {
    return this.auth.logout(user);
  }
}
