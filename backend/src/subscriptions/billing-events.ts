import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { billingChange, type BillingEvent } from './domain/billing';
import type { Plan } from './domain/plans';
import { PAYMENT_GATEWAY, type PaymentGateway } from './payment-gateway';

interface Target {
  userId: string | null;
  boughtPlan: Plan | null;
}

type Known = Exclude<BillingEvent, { kind: 'ignored' }>;

const BILLING_STATE = {
  plan: true,
  endsAt: true,
  paidThrough: true,
  providerSubscriptionId: true,
  providerCustomerId: true,
} as const;

@Injectable()
export class BillingEvents {
  private readonly logger = new Logger(BillingEvents.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
  ) {}

  async apply(event: BillingEvent, now: Date = new Date()): Promise<void> {
    if (event.kind === 'ignored') return;
    const target = await this.targetOf(event);
    if (!target) {
      this.logger.warn(`Payment event ${event.id} matches no subscription.`);
      return;
    }
    const { userId } = target;
    if (userId === null) {
      await this.cancelOrphan(event);
      return;
    }

    const replaced = await this.prisma.$transaction(async (tx) => {
      const fresh = await tx.paymentEvent.createMany({
        data: [{ id: event.id }],
        skipDuplicates: true,
      });
      if (fresh.count === 0) return null;
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`billing:${userId}`}))::text`;
      const current = await tx.subscription.findUnique({
        where: { userId: userId },
        select: BILLING_STATE,
      });
      const change = billingChange(current, event, target.boughtPlan, now);
      if (!change) return null;
      await tx.subscription.upsert({
        where: { userId: userId },
        create: { userId, ...change },
        update: change,
      });
      const previous = current?.providerSubscriptionId ?? null;
      const next = change.providerSubscriptionId;
      return previous !== null && next && next !== previous ? previous : null;
    });

    if (replaced) await this.cancelReplaced(replaced);
  }

  private async cancelReplaced(subscriptionId: string): Promise<void> {
    try {
      await this.gateway.cancel(subscriptionId);
    } catch {
      this.logger.error(
        `Replaced subscription ${subscriptionId} is still active at the provider.`,
      );
    }
  }

  private async cancelOrphan(event: Known): Promise<void> {
    if (!('subscriptionId' in event)) return;
    try {
      await this.gateway.cancel(event.subscriptionId);
    } catch {
      this.logger.error(
        `Subscription ${event.subscriptionId} has no account and is still active at the provider.`,
      );
    }
  }

  private async targetOf(event: Known): Promise<Target | null> {
    if (
      event.kind === 'checkout_paid' ||
      event.kind === 'subscription_started'
    ) {
      return this.buyerOf(event.checkoutId);
    }

    const known = await this.prisma.subscription.findUnique({
      where: { providerSubscriptionId: event.subscriptionId },
      select: { userId: true },
    });
    if (known) return { userId: known.userId, boughtPlan: null };
    if (event.kind !== 'payment_paid') return null;

    const checkoutId = await this.gateway.checkoutOf(event.subscriptionId);
    return checkoutId ? this.buyerOf(checkoutId) : null;
  }

  private async buyerOf(checkoutId: string): Promise<Target | null> {
    const checkout = await this.prisma.subscriptionCheckout.findUnique({
      where: { providerCheckoutId: checkoutId },
      select: { userId: true, plan: true },
    });
    return checkout
      ? { userId: checkout.userId, boughtPlan: checkout.plan }
      : null;
  }
}
