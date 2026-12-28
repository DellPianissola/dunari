import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AssistantModule } from './assistant/assistant.module';
import { AuthModule } from './auth/auth.module';
import { validationPipe } from './common/validation';
import { EntitlementsModule } from './entitlements/entitlements.module';
import { HealthModule } from './health/health.module';
import { LedgerModule } from './ledger/ledger.module';
import { PrismaModule } from './prisma/prisma.module';
import { SpacesModule } from './spaces/spaces.module';
import { VersionModule } from './version/version.module';

@Module({
  imports: [
    PrismaModule,
    EntitlementsModule,
    HealthModule,
    AuthModule,
    SpacesModule,
    LedgerModule,
    AssistantModule,
    VersionModule,
  ],
  providers: [{ provide: APP_PIPE, useValue: validationPipe() }],
})
export class AppModule {}
