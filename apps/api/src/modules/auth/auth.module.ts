import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Resend } from 'resend';
import { ENV, type Env } from '../../config/env.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SessionAuthGuard } from './guards/session-auth.guard.js';
import { ResendCodeSender } from './resend-code.sender.js';
import { ResetTokenStore } from './reset-token.store.js';
import { SessionStore } from './session.store.js';
import {
  ConsoleCodeSender,
  VerificationCodeSender,
} from './verification-code.sender.js';
import { VerificationCodeStore } from './verification-code.store.js';

@Global()
@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionStore,
    VerificationCodeStore,
    ResetTokenStore,
    {
      provide: VerificationCodeSender,
      inject: [ENV],
      // Resend when there's a key (always in production, see env.ts); else the log.
      useFactory: (env: Env): VerificationCodeSender =>
        env.RESEND_API_KEY && env.EMAIL_FROM
          ? new ResendCodeSender(new Resend(env.RESEND_API_KEY).emails, {
              from: env.EMAIL_FROM,
            })
          : new ConsoleCodeSender(),
    },
    { provide: APP_GUARD, useClass: SessionAuthGuard },
  ],
  exports: [SessionStore],
})
export class AuthModule {}
