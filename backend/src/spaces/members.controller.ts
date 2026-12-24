import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { type AuthUser, CurrentUser } from '../auth/current-user';
import { PasswordConfirmationDto } from '../credentials/dto';
import { TransferOwnershipDto } from './dto';
import { MembersService } from './members.service';
import { RequiresSpaceMember, SpaceId } from './space-member.guard';
import { SpaceRemovalService } from './space-removal.service';
import type { SpaceView } from './spaces.service';

@Controller('spaces/:spaceId')
@RequiresSpaceMember()
export class MembersController {
  constructor(
    private readonly members: MembersService,
    private readonly removal: SpaceRemovalService,
  ) {}

  @UseGuards(ThrottlerGuard)
  @Delete()
  @HttpCode(204)
  delete(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
    @Body() dto: PasswordConfirmationDto,
  ): Promise<void> {
    return this.removal.delete(user.id, spaceId, dto.password);
  }

  @Delete('members/:userId')
  @HttpCode(204)
  end(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
    @Param('userId') userId: string,
  ): Promise<void> {
    return this.members.end(user.id, spaceId, userId);
  }

  @Put('owner')
  transferOwnership(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
    @Body() dto: TransferOwnershipDto,
  ): Promise<SpaceView> {
    return this.members.transferOwnership(user.id, spaceId, dto.userId);
  }
}
