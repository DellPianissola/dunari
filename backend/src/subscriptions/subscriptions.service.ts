import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { endOfAccess, firstChargeOn, isRenewing } from './domain/billing';
import {
  PLAN_CYCLE_MONTHS,
  PLAN_PRICE_CENTS,
  includesGuide,
  planInForce,
  type Plan,
} from './domain/plans';
import { PAYMENT_GATEWAY, type PaymentGateway } from './payment-gateway';

export const PLAN_NOT_FOR_SALE = 'Este plano não está à venda.';
export const CHECKOUT_UNAVAILABLE =
  'A assinatura pelo Dunari ainda não está disponível.';
export const ALREADY_SUBSCRIBED = 'Você já tem uma assinatura ativa.';
export const PAYMENT_UNREACHABLE =
  'O pagamento está fora do ar. Tente de novo em instantes.';
export const NOTHING_TO_CANCEL =
  'Você não tem uma assinatura ativa para cancelar.';

export interface SubscriptionView {
  plan: Plan;
  endsAt: string | null;
  renews: boolean;
  courtesy: boolean;
}

export interface CheckoutView {
  url: string;
}

interface StoredSubscription {
  plan: Plan;
  endsAt: Date | null;
  providerSubscriptionId: string | null;
}

const STORED = {
  plan: true,
  endsAt: true,
  paidThrough: true,
  providerSubscriptionId: true,
} as const;

function subscriptionView(
  subscription: StoredSubscription | null,
  granted: boolean,
  now: Date,
): SubscriptionView {
  const endsAt = subscription?.endsAt ?? null;
  const plan = planInForce(subscription, now);
  return {
    plan,
    endsAt: endsAt !== null && endsAt > now ? endsAt.toISOString() : null,
    renews: isRenewing(subscription),
    courtesy: granted && !includesGuide(plan),
  };
}

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
  ) {}

  async get(userId: string, now: Date = new Date()): Promise<SubscriptionView> {
    const [subscription, user] = await Promise.all([
      this.stored(userId),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { assistantAccess: true },
      }),
    ]);
    return subscriptionView(subscription, user?.assistantAccess ?? false, now);
  }

  async checkout(
    userId: string,
    plan: Plan,
    now: Date = new Date(),
  ): Promise<CheckoutView> {
    const priceCents = PLAN_PRICE_CENTS[plan];
    const cycleMonths = PLAN_CYCLE_MONTHS[plan];
    if (priceCents === null || cycleMonths === null) {
      throw new BadRequestException(PLAN_NOT_FOR_SALE);
    }
    const current = await this.stored(userId);
    if (isRenewing(current)) {
      throw new ConflictException(ALREADY_SUBSCRIBED);
    }
    const checkout = await this.reaching(() =>
      this.gateway.createCheckout({
        userId,
        plan,
        priceCents,
        cycleMonths,
        firstChargeOn: firstChargeOn(current, now),
      }),
    );
    if (checkout === null) throw new ConflictException(CHECKOUT_UNAVAILABLE);
    await this.remember(checkout.id, userId, plan);
    return { url: checkout.url };
  }

  // The checkout already exists at the provider: paid without this row, it matches nobody.
  private async remember(
    providerCheckoutId: string,
    userId: string,
    plan: Plan,
  ): Promise<void> {
    const data = { providerCheckoutId, userId, plan };
    try {
      await this.prisma.subscriptionCheckout.create({ data });
    } catch {
      try {
        await this.prisma.subscriptionCheckout.create({ data });
      } catch (error) {
        this.logger.error(
          `Checkout ${providerCheckoutId} exists at the provider and was not recorded.`,
        );
        throw error;
      }
    }
  }

  async cancel(
    userId: string,
    now: Date = new Date(),
  ): Promise<SubscriptionView> {
    if (!(await this.endRenewal(userId, now))) {
      throw new ConflictException(NOTHING_TO_CANCEL);
    }
    return this.get(userId, now);
  }

  // The provider first: if it fails, the subscription is still whole and can be cancelled again.
  private async endRenewal(userId: string, now: Date): Promise<boolean> {
    const subscription = await this.stored(userId);
    if (!isRenewing(subscription)) return false;
    const { providerSubscriptionId } = subscription;
    await this.reaching(() => this.gateway.cancel(providerSubscriptionId));
    await this.prisma.subscription.update({
      where: { userId },
      data: { endsAt: endOfAccess(now, subscription.paidThrough) },
    });
    return true;
  }

  private async reaching<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      this.logger.error(
        error instanceof Error ? error.message : 'Payment provider failed.',
      );
      throw new ServiceUnavailableException(PAYMENT_UNREACHABLE);
    }
  }

  private stored(userId: string) {
    return this.prisma.subscription.findUnique({
      where: { userId },
      select: STORED,
    });
  }
}
