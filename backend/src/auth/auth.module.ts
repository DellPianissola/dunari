import {
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import cookieParser from 'cookie-parser';
import { intEnv, requireEnv } from '../common/env';
import { CredentialsModule } from '../credentials/credentials.module';
import { MailModule } from '../mail/mail.module';
import { SpacesModule } from '../spaces/spaces.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { AccountClosureService } from './account-closure.service';
import { AccountEmailController } from './account-email.controller';
import { AccountEmailService } from './account-email.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { authThrottling } from './throttling';

@Module({
  imports: [
    SpacesModule,
    MailModule,
    CredentialsModule,
    SubscriptionsModule,
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: requireEnv('JWT_SECRET'),
        signOptions: { expiresIn: intEnv('ACCESS_TTL_SECONDS', 900) },
      }),
    }),
    ThrottlerModule.forRoot(authThrottling()),
  ],
  controllers: [AuthController, AccountEmailController],
  providers: [
    AuthService,
    AccountEmailService,
    AccountClosureService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(cookieParser()).forRoutes(AuthController);
  }
}
