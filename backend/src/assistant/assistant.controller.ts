import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpException,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import { IsArray } from 'class-validator';
import type { Response } from 'express';
import { type AuthUser, CurrentUser } from '../auth/current-user';
import { RequiresEntitlement } from '../entitlements/entitlement.guard';
import { RequiresSpaceMember, SpaceId } from '../spaces/space-member.guard';
import { AssistantService, type AssistantStatus } from './assistant.service';
import { ASSISTANT_FAILED, INVALID_CONVERSATION } from './messages';

export class AssistantMessagesDto {
  @IsArray({ message: INVALID_CONVERSATION })
  messages!: unknown[];
}

export type AssistantStreamEvent =
  | { type: 'text'; text: string }
  | { type: 'done'; content: unknown[]; stopReason: string | null }
  | { type: 'error'; message: string };

function send(response: Response, event: AssistantStreamEvent): void {
  if (response.destroyed) return;
  if (!response.headersSent) {
    response.status(200).set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    });
  }
  response.write(`data: ${JSON.stringify(event)}\n\n`);
}

@Controller('spaces/:spaceId/assistant')
@RequiresSpaceMember()
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Get()
  status(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
  ): Promise<AssistantStatus> {
    return this.assistant.status(user.id, spaceId);
  }

  @Put('consent')
  @HttpCode(204)
  consent(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
  ): Promise<void> {
    return this.assistant.setConsent(user.id, spaceId, true);
  }

  @Delete('consent')
  @HttpCode(204)
  withdraw(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
  ): Promise<void> {
    return this.assistant.setConsent(user.id, spaceId, false);
  }

  // The model call is never aborted when the client leaves: its tokens must reach the monthly cap.
  @RequiresEntitlement('assistant')
  @Post('messages')
  async messages(
    @CurrentUser() user: AuthUser,
    @SpaceId() spaceId: string,
    @Body() dto: AssistantMessagesDto,
    @Res() response: Response,
  ): Promise<void> {
    try {
      const reply = await this.assistant.reply(
        user.id,
        spaceId,
        dto.messages,
        (text) => send(response, { type: 'text', text }),
      );
      send(response, {
        type: 'done',
        content: reply.content,
        stopReason: reply.stopReason,
      });
    } catch (error) {
      if (!response.headersSent && !response.destroyed) throw error;
      send(response, {
        type: 'error',
        message:
          error instanceof HttpException ? error.message : ASSISTANT_FAILED,
      });
    }
    if (!response.destroyed) response.end();
  }
}
