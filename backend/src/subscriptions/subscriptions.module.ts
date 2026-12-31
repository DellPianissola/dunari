import { Module } from '@nestjs/common';
import { AsaasPaymentGateway } from './asaas/asaas.gateway';
import { AsaasWebhookController } from './asaas/asaas-webhook.controller';
import { BillingEvents } from './billing-events';
import { NoPaymentGateway, PAYMENT_GATEWAY } from './payment-gateway';
import { SubscriptionsClosure } from './subscriptions-closure';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';

@Module({
  controllers: [SubscriptionsController, AsaasWebhookController],
  providers: [
    SubscriptionsService,
    SubscriptionsClosure,
    BillingEvents,
    {
      provide: PAYMENT_GATEWAY,
      useFactory: () =>
        process.env.ASAAS_API_KEY
          ? new AsaasPaymentGateway()
          : new NoPaymentGateway(),
    },
  ],
  exports: [SubscriptionsClosure],
})
export class SubscriptionsModule {}
