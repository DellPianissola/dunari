import { Module } from '@nestjs/common';
import { CredentialsModule } from '../credentials/credentials.module';
import { InvitesController, RedeemController } from './invites.controller';
import { InvitesService } from './invites.service';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { SpaceMemberGuard } from './space-member.guard';
import { SpaceRemovalService } from './space-removal.service';
import { SpacesController } from './spaces.controller';
import { SpacesService } from './spaces.service';

@Module({
  imports: [CredentialsModule],
  controllers: [
    SpacesController,
    InvitesController,
    RedeemController,
    MembersController,
  ],
  providers: [
    SpacesService,
    SpaceRemovalService,
    MembersService,
    InvitesService,
    SpaceMemberGuard,
  ],
  exports: [SpacesService, SpaceRemovalService, SpaceMemberGuard],
})
export class SpacesModule {}
