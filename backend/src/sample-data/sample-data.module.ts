import { Module } from '@nestjs/common';
import { CredentialsModule } from '../credentials/credentials.module';
import { PrismaModule } from '../prisma/prisma.module';
import { SpaceRemovalService } from '../spaces/space-removal.service';
import { SpacesService } from '../spaces/spaces.service';
import { ReviewAccountService } from './review-account.service';

@Module({
  imports: [PrismaModule, CredentialsModule],
  providers: [ReviewAccountService, SpacesService, SpaceRemovalService],
})
export class SampleDataModule {}
