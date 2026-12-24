import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { type AuthUser, CurrentUser } from '../auth/current-user';
import { RedeemInviteDto } from './dto';
import {
  type CreatedInvite,
  InvitesService,
  type InviteView,
} from './invites.service';
import { RequiresSpaceMember, SpaceId } from './space-member.guard';
import type { SpaceView } from './spaces.service';

@Controller('spaces/:spaceId/invites')
@RequiresSpaceMember()
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
  ): Promise<CreatedInvite> {
    return this.invites.create(user.id, spaceId);
  }

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
  ): Promise<InviteView[]> {
    return this.invites.listPending(user.id, spaceId);
  }

  @Delete(':inviteId')
  @HttpCode(204)
  revoke(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
    @Param('inviteId') inviteId: string,
  ): Promise<void> {
    return this.invites.revoke(user.id, spaceId, inviteId);
  }
}

@Controller('invites')
export class RedeemController {
  constructor(private readonly invites: InvitesService) {}

  @UseGuards(ThrottlerGuard)
  @Post('redeem')
  @HttpCode(200)
  redeem(
    @CurrentUser() user: AuthUser,
    @Body() dto: RedeemInviteDto,
  ): Promise<SpaceView> {
    return this.invites.redeem(user.id, dto.code);
  }
}
