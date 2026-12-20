import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { validationPipe } from './common/validation';
import { HealthModule } from './health/health.module';
import { LedgerModule } from './ledger/ledger.module';
import { PrismaModule } from './prisma/prisma.module';
import { SpacesModule } from './spaces/spaces.module';

@Module({
  imports: [PrismaModule, HealthModule, AuthModule, SpacesModule, LedgerModule],
  providers: [{ provide: APP_PIPE, useValue: validationPipe() }],
})
export class AppModule {}
