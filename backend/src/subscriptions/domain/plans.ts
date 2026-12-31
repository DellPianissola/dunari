export const PLANS = ['FREE', 'MONTHLY', 'YEARLY'] as const;

export type Plan = (typeof PLANS)[number];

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

export const PLAN_CHECKOUT_NAMES: Record<Plan, string> = {
  FREE: 'Dunari Gratuito',
  MONTHLY: 'Khazin do Dunari, plano mensal',
  YEARLY: 'Khazin do Dunari, plano anual',
};

export const CHECKOUT_RETURN_PATHS = {
  paid: '/?assinatura=paga',
  left: '/?assinatura=aberta',
} as const;

export function checkoutReturnUrls(webUrl: string): {
  paid: string;
  left: string;
} {
  const origin = webUrl.replace(/\/$/, '');
  return {
    paid: `${origin}${CHECKOUT_RETURN_PATHS.paid}`,
    left: `${origin}${CHECKOUT_RETURN_PATHS.left}`,
  };
}

export function planInForce(
  subscription: { plan: Plan; endsAt: Date | null } | null,
  now: Date,
): Plan {
  if (!subscription) return 'FREE';
  const ended = subscription.endsAt !== null && subscription.endsAt <= now;
  return ended ? 'FREE' : subscription.plan;
}

export const includesGuide = (plan: Plan): boolean => plan !== 'FREE';
