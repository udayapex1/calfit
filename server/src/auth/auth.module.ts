import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import type { Env } from '../config/env.schema.js';
import { AuthMeController } from './auth-me.controller.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { createGoogleTokenVerifier, GoogleTokenVerifier } from './google-token-verifier.js';
import { GymMemberLinkService } from './gym-member-link.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { LogoutService } from './logout.service.js';
import { ParentalConsentPolicy } from '../common/profile/parental-consent.policy.js';
import { MeService } from './me.service.js';
import { createOtpSender, OtpSender } from './otp-sender.js';
import { OtpService } from './otp.service.js';
import { PhoneVerificationController } from './phone-verification.controller.js';
import { PhoneVerificationService } from './phone-verification.service.js';
import { RefreshService } from './refresh.service.js';
import { SessionController } from './session.controller.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_ACCESS_SECRET', { infer: true }),
        signOptions: { algorithm: 'HS256' as const },
        verifyOptions: { algorithms: ['HS256' as const] },
      }),
    }),
  ],
  controllers: [AuthController, PhoneVerificationController, AuthMeController, SessionController],
  // Used by the users module: guardian codes and the consent rules.
  exports: [OtpService, ParentalConsentPolicy],
  providers: [
    AuthService,
    MeService,
    RefreshService,
    LogoutService,
    GymMemberLinkService,
    ParentalConsentPolicy,
    OtpService,
    PhoneVerificationService,
    { provide: GoogleTokenVerifier, inject: [ConfigService], useFactory: createGoogleTokenVerifier },
    { provide: OtpSender, inject: [ConfigService], useFactory: createOtpSender },
    // Protects every route unless it is marked @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule {}
