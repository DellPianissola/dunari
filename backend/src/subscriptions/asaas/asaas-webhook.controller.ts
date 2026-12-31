import { timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { Public } from '../../auth/current-user';
import { BillingEvents } from '../billing-events';
import { ASAAS_TOKEN_HEADER, billingEventOf } from './asaas-events';

function sameToken(expected: string, given: string): boolean {
  const [a, b] = [Buffer.from(expected), Buffer.from(given)];
  return a.length === b.length && timingSafeEqual(a, b);
}

@Controller('subscription/webhooks/asaas')
@Public()
export class AsaasWebhookController {
  private readonly token = process.env.ASAAS_WEBHOOK_TOKEN ?? '';

  constructor(private readonly billing: BillingEvents) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async receive(
    @Headers(ASAAS_TOKEN_HEADER) given: string | undefined,
    @Body() body: unknown,
  ): Promise<void> {
    if (this.token === '' || !given || !sameToken(this.token, given)) {
      throw new UnauthorizedException();
    }
    const event = billingEventOf(body);
    if (!event) throw new BadRequestException();
    await this.billing.apply(event);
  }
}
