import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import { type AuthUser, CurrentUser } from '../auth/current-user';
import { RequiresEntitlement } from '../entitlements/entitlement.guard';
import { RequiresSpaceMember, SpaceId } from '../spaces/space-member.guard';
import type { ChangeFeed } from './change-feed';
import { ChangesService, type PushChangesResult } from './changes.service';
import { MAX_OPERATIONS } from './domain/operations';

const INT4_MAX = 2_147_483_647;
const BAD_CURSOR = 'Cursor inválido.';

export class ChangesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: BAD_CURSOR })
  @Min(0, { message: BAD_CURSOR })
  @Max(INT4_MAX, { message: BAD_CURSOR })
  since?: number;
}

export class PushChangesDto {
  @IsArray({ message: 'Envie a lista de operações.' })
  @ArrayMaxSize(MAX_OPERATIONS, {
    message: `Envie no máximo ${MAX_OPERATIONS} operações por vez.`,
  })
  operations!: unknown[];
}

@Controller('spaces/:spaceId/changes')
@RequiresSpaceMember()
export class ChangesController {
  constructor(private readonly changes: ChangesService) {}

  @Get()
  pull(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
    @Query() query: ChangesQueryDto,
  ): Promise<ChangeFeed> {
    return this.changes.pull(user.id, spaceId, query.since ?? 0);
  }

  @RequiresEntitlement('ledger')
  @Post()
  @HttpCode(200)
  push(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
    @Body() dto: PushChangesDto,
  ): Promise<PushChangesResult> {
    return this.changes.push(user.id, spaceId, dto.operations);
  }
}
