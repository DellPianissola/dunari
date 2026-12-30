import type { Plan, SubscriptionView } from '../api/subscription';
import { formatCents } from './money';

export const PLANS: readonly Plan[] = ['FREE', 'MONTHLY', 'YEARLY'];

export const PLAN_NAMES: Record<Plan, string> = {
  FREE: 'Gratuito',
  MONTHLY: 'Mensal',
  YEARLY: 'Anual',
};

export const PLAN_PRICE_CENTS: Record<Plan, number | null> = {
  FREE: null,
  MONTHLY: 590,
  YEARLY: 4990,
};

export const PLAN_CYCLE_MONTHS: Record<Plan, number | null> = {
  FREE: null,
  MONTHLY: 1,
  YEARLY: 12,
};

export const CHECKOUT_RETURN_PATHS = {
  paid: '/?assinatura=paga',
  left: '/?assinatura=aberta',
} as const;

export const PAID_RETURN = { param: 'assinatura', value: 'paga' } as const;

export const PAYMENT_WAIT = { everyMs: 3000, forMs: 600_000 } as const;

const YEAR_MONTHS = 12;
const PERCENT = 100;

export function isCheckoutReturn(search: string): boolean {
  return new URLSearchParams(search).has(PAID_RETURN.param);
}

export function paidCheckoutReturn(search: string): boolean {
  return (
    new URLSearchParams(search).get(PAID_RETURN.param) === PAID_RETURN.value
  );
}

export function withoutCheckoutReturn(search: string): string {
  const params = new URLSearchParams(search);
  params.delete(PAID_RETURN.param);
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}

export const PLAN_TEXTS = {
  title: 'Assinatura',
  includes:
    'Quem assina fala com o Guia: ele lê o seu espaço, responde sobre os seus gastos e propõe mudanças.',
  subscribe: 'Assinar',
  cancel: 'Cancelar assinatura',
  cancelMessage: 'O Guia segue com você até o fim do período já pago.',
  payNotice:
    'O pagamento é feito na página segura do Asaas, que abre em outra aba. Esta tela muda sozinha quando o pagamento entrar.',
  goPay: 'Ir para o pagamento',
  waiting: 'Aguardando o pagamento na outra aba.',
  paid: 'Pagamento recebido. Seu plano muda em instantes.',
  guideOff: 'O Guia está fora do ar agora. Sua assinatura segue valendo.',
} as const;

const RENEWS: Record<Plan, string | null> = {
  FREE: null,
  MONTHLY: 'Renova todo mês no cartão',
  YEARLY: 'Renova todo ano no cartão',
};

export function planPrice(plan: Plan): string | null {
  const cents = PLAN_PRICE_CENTS[plan];
  const months = PLAN_CYCLE_MONTHS[plan];
  if (cents === null || months === null) return null;
  return `${formatCents(cents)} por ${months === YEAR_MONTHS ? 'ano' : 'mês'}`;
}

export function yearlySaving(): string | null {
  const [monthly, yearly] = [PLAN_PRICE_CENTS.MONTHLY, PLAN_PRICE_CENTS.YEARLY];
  if (monthly === null || yearly === null) return null;
  const full = monthly * YEAR_MONTHS;
  const percent = Math.floor(((full - yearly) * PERCENT) / full);
  return percent > 0 ? `${percent}% a menos que 12 meses do mensal` : null;
}

const two = (value: number) => String(value).padStart(2, '0');

function formatDay(iso: string): string {
  const at = new Date(iso);
  return `${two(at.getDate())}/${two(at.getMonth() + 1)}/${at.getFullYear()}`;
}

export interface PlanOffer {
  plan: Plan;
  name: string;
  price: string;
  saving: string | null;
}

export interface PlanStatus {
  planName: string;
  status: string | null;
  renews: boolean;
  offers: PlanOffer[];
}

const ON_SALE: readonly Plan[] = ['MONTHLY', 'YEARLY'];

function offersFor(subscription: SubscriptionView): PlanOffer[] {
  const open = subscription.plan === 'FREE' || Boolean(subscription.endsAt);
  if (subscription.renews || !open) return [];
  return ON_SALE.flatMap((plan) => {
    const price = planPrice(plan);
    if (price === null) return [];
    const saving = plan === 'YEARLY' ? yearlySaving() : null;
    return [{ plan, name: PLAN_NAMES[plan], price, saving }];
  });
}

export function planStatus(subscription: SubscriptionView): PlanStatus {
  const ends = subscription.endsAt
    ? `Vale até ${formatDay(subscription.endsAt)}`
    : null;
  return {
    planName: PLAN_NAMES[subscription.plan],
    status: subscription.renews ? RENEWS[subscription.plan] : ends,
    renews: subscription.renews,
    offers: offersFor(subscription),
  };
}
