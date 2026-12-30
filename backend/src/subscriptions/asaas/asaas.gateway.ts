import { intEnv, requireEnv } from '../../common/env';
import { localDay } from '../../common/local-day';
import { PLAN_CHECKOUT_NAMES, checkoutReturnUrls } from '../domain/plans';
import type {
  Checkout,
  CheckoutOrder,
  PaymentGateway,
} from '../payment-gateway';

const CENTS = 100;
const ASAAS_TIMEZONE = 'America/Sao_Paulo';
const NOT_FOUND = 404;
const YEAR_MONTHS = 12;

interface AsaasCheckout {
  id: string;
  link: string;
}

interface AsaasSubscription {
  checkoutSession?: string | null;
}

async function refusalOf(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    errors?: { description?: string }[];
  } | null;
  return (body?.errors ?? []).map((error) => error.description).join(' ');
}

export function asaasCycle(cycleMonths: number): 'MONTHLY' | 'YEARLY' {
  if (cycleMonths === 1) return 'MONTHLY';
  if (cycleMonths === YEAR_MONTHS) return 'YEARLY';
  throw new Error(`No Asaas cycle of ${cycleMonths} months.`);
}

export class AsaasPaymentGateway implements PaymentGateway {
  private readonly apiUrl = requireEnv('ASAAS_API_URL').replace(/\/$/, '');
  private readonly apiKey = requireEnv('ASAAS_API_KEY');
  private readonly webUrl = requireEnv('WEB_PUBLIC_URL');
  private readonly timeoutMs = intEnv('ASAAS_TIMEOUT_MS', 10000);
  private readonly checkoutMinutes = intEnv('ASAAS_CHECKOUT_MINUTES', 60);

  async createCheckout(order: CheckoutOrder): Promise<Checkout> {
    const urls = checkoutReturnUrls(this.webUrl);
    const checkout = await this.request<AsaasCheckout>('POST', '/checkouts', {
      billingTypes: ['CREDIT_CARD'],
      chargeTypes: ['RECURRENT'],
      minutesToExpire: this.checkoutMinutes,
      externalReference: order.userId,
      callback: {
        successUrl: urls.paid,
        cancelUrl: urls.left,
        expiredUrl: urls.left,
      },
      items: [
        {
          name: PLAN_CHECKOUT_NAMES[order.plan],
          quantity: 1,
          value: order.priceCents / CENTS,
        },
      ],
      subscription: {
        cycle: asaasCycle(order.cycleMonths),
        nextDueDate:
          order.firstChargeOn ?? localDay(new Date(), ASAAS_TIMEZONE),
      },
    });
    return { id: checkout.id, url: checkout.link };
  }

  async checkoutOf(subscriptionId: string): Promise<string | null> {
    const subscription = await this.request<AsaasSubscription | null>(
      'GET',
      `/subscriptions/${encodeURIComponent(subscriptionId)}`,
    );
    return subscription?.checkoutSession ?? null;
  }

  async cancel(subscriptionId: string): Promise<void> {
    await this.request(
      'DELETE',
      `/subscriptions/${encodeURIComponent(subscriptionId)}`,
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const response = await fetch(`${this.apiUrl}${path}`, {
      method,
      signal: AbortSignal.timeout(this.timeoutMs),
      headers: {
        access_token: this.apiKey,
        'Content-Type': 'application/json',
        'User-Agent': 'dunari',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === NOT_FOUND && method !== 'POST') return null as T;
    if (!response.ok) {
      throw new Error(
        `Asaas HTTP ${response.status}: ${await refusalOf(response)}`,
      );
    }
    return (await response.json()) as T;
  }
}
