import { Module } from '@nestjs/common';
import { InvitesController, RedeemController } from './invites.controller';
import { InvitesService } from './invites.service';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { SpaceMemberGuard } from './space-member.guard';
import { SpacesController } from './spaces.controller';
import { SpacesService } from './spaces.service';

@Module({
  controllers: [
    SpacesController,
    InvitesController,
    RedeemController,
    MembersController,
  ],
  providers: [SpacesService, MembersService, InvitesService, SpaceMemberGuard],
  exports: [SpacesService, SpaceMemberGuard],
})
export class SpacesModule {}
