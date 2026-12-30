import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { type AuthUser, CurrentUser } from '../auth/current-user';
import { CheckoutDto } from './dto';
import {
  type CheckoutView,
  type SubscriptionView,
  SubscriptionsService,
} from './subscriptions.service';

@Controller('subscription')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  get(@CurrentUser() user: AuthUser): Promise<SubscriptionView> {
    return this.subscriptions.get(user.id);
  }

  @Post('checkout')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  checkout(
    @CurrentUser() user: AuthUser,
    @Body() dto: CheckoutDto,
  ): Promise<CheckoutView> {
    return this.subscriptions.checkout(user.id, dto.plan);
  }

  @Delete()
  cancel(@CurrentUser() user: AuthUser): Promise<SubscriptionView> {
    return this.subscriptions.cancel(user.id);
  }
}
