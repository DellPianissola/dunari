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
  pitch: 'Assine e fale com o Khazin',
  benefits: [
    'Responde sobre os seus gastos, do mês e do ano',
    'Mostra onde dá para economizar',
    'Propõe lançamentos e ajustes, e nada entra sem você confirmar',
  ],
  inPlan: 'Faço parte da assinatura do Dunari.',
  subscribeOn: 'Para assinar, acesse',
  courtesyName: 'Passe livre',
  courtesy: 'O Khazin é por conta da casa. Você não precisa assinar.',
  subscribe: 'Assinar',
  cancel: 'Cancelar assinatura',
  cancelMessage: 'O Khazin segue com você até o fim do período já pago.',
  payNotice:
    'O pagamento é feito na página segura do Asaas, que abre em outra aba. Esta tela muda sozinha quando o pagamento entrar.',
  goPay: 'Ir para o pagamento',
  waiting: 'Aguardando o pagamento na outra aba.',
  paid: 'Pagamento recebido. Seu plano muda em instantes.',
  guideOff: 'O Khazin está fora do ar agora. Sua assinatura segue valendo.',
} as const;

const RENEWS: Record<Plan, string | null> = {
  FREE: null,
  MONTHLY: 'Renova todo mês no cartão',
  YEARLY: 'Renova todo ano no cartão',
};

const CYCLES = { month: 'por mês', year: 'por ano' } as const;

function cycleOf(months: number): string {
  return months === YEAR_MONTHS ? CYCLES.year : CYCLES.month;
}

export function planPrice(plan: Plan): string | null {
  const cents = PLAN_PRICE_CENTS[plan];
  const months = PLAN_CYCLE_MONTHS[plan];
  if (cents === null || months === null) return null;
  return `${formatCents(cents)} ${cycleOf(months)}`;
}

export function monthlyShare(cents: number, months: number): number {
  const spare = cents % months;
  return (cents - spare) / months + (spare > 0 ? 1 : 0);
}

function yearAtMonthlyPrice(): number | null {
  const [monthly, yearly] = [PLAN_PRICE_CENTS.MONTHLY, PLAN_PRICE_CENTS.YEARLY];
  if (monthly === null || yearly === null) return null;
  const full = monthly * YEAR_MONTHS;
  return full > yearly ? full : null;
}

export function yearlySaving(): string | null {
  const full = yearAtMonthlyPrice();
  const yearly = PLAN_PRICE_CENTS.YEARLY;
  if (full === null || yearly === null) return null;
  const percent = Math.floor(((full - yearly) * PERCENT) / full);
  return percent > 0 ? `Economize ${percent}%` : null;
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
  amount: string;
  cycle: string;
  was: string | null;
  perMonth: string | null;
  saving: string | null;
  featured: boolean;
}

export interface PlanStatus {
  planName: string;
  status: string | null;
  renews: boolean;
  paying: boolean;
  offers: PlanOffer[];
}

const ON_SALE: readonly Plan[] = ['MONTHLY', 'YEARLY'];

function offersFor(subscription: SubscriptionView): PlanOffer[] {
  const open = subscription.plan === 'FREE' || Boolean(subscription.endsAt);
  if (subscription.renews || subscription.courtesy || !open) return [];
  return ON_SALE.flatMap((plan) => {
    const price = planPrice(plan);
    const cents = PLAN_PRICE_CENTS[plan];
    const months = PLAN_CYCLE_MONTHS[plan];
    if (price === null || cents === null || months === null) return [];
    const full = plan === 'YEARLY' ? yearAtMonthlyPrice() : null;
    const featured = full !== null;
    return [
      {
        plan,
        name: PLAN_NAMES[plan],
        price,
        amount: formatCents(cents),
        cycle: cycleOf(months),
        was: full === null ? null : formatCents(full),
        perMonth: featured
          ? `${formatCents(monthlyShare(cents, months))} ${CYCLES.month}`
          : null,
        saving: featured ? yearlySaving() : null,
        featured,
      },
    ];
  });
}

export function planStatus(subscription: SubscriptionView): PlanStatus {
  const ends = subscription.endsAt
    ? `Vale até ${formatDay(subscription.endsAt)}`
    : null;
  const paid = subscription.renews ? RENEWS[subscription.plan] : ends;
  return {
    planName: subscription.courtesy
      ? PLAN_TEXTS.courtesyName
      : PLAN_NAMES[subscription.plan],
    status: subscription.courtesy ? PLAN_TEXTS.courtesy : paid,
    renews: subscription.renews,
    paying: subscription.courtesy || subscription.plan !== 'FREE',
    offers: offersFor(subscription),
  };
}
