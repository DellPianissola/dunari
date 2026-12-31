import { PLAN_CYCLE_MONTHS, type Plan } from './plans';

export type BillingEvent =
  | { kind: 'ignored'; id: string }
  | { kind: 'checkout_paid'; id: string; checkoutId: string }
  | {
      kind: 'subscription_started';
      id: string;
      checkoutId: string;
      subscriptionId: string;
      customerId: string | null;
    }
  | {
      kind: 'payment_paid';
      id: string;
      subscriptionId: string;
      customerId: string | null;
      dueDate: string;
    }
  | {
      kind: 'payment_overdue';
      id: string;
      subscriptionId: string;
      dueDate: string;
    }
  | { kind: 'payment_reversed'; id: string; subscriptionId: string }
  | { kind: 'subscription_ended'; id: string; subscriptionId: string };

export interface BillingState {
  plan: Plan;
  endsAt: Date | null;
  paidThrough: Date | null;
  providerSubscriptionId: string | null;
  providerCustomerId: string | null;
}

export type BillingChange = Partial<BillingState>;

export function paidThroughAfter(dueDate: string, months: number): Date {
  const [year, month, day] = dueDate.split('-').map(Number);
  const target = month - 1 + months;
  const lastDay = new Date(Date.UTC(year, target + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, target, Math.min(day, lastDay)));
}

function cycleEnd(plan: Plan, dueDate: string): Date | null {
  const months = PLAN_CYCLE_MONTHS[plan];
  return months === null ? null : paidThroughAfter(dueDate, months);
}

export function endOfAccess(now: Date, paidThrough: Date | null): Date {
  return paidThrough !== null && paidThrough > now ? paidThrough : now;
}

export function firstChargeOn(
  state: Pick<BillingState, 'endsAt' | 'paidThrough'> | null,
  now: Date,
): string | null {
  if (!state?.endsAt || !state.paidThrough) return null;
  const stillPaid = state.endsAt > now && state.paidThrough > now;
  return stillPaid ? state.paidThrough.toISOString().slice(0, 10) : null;
}

type RenewalState = Pick<BillingState, 'providerSubscriptionId' | 'endsAt'>;

export function isRenewing<T extends RenewalState>(
  state: T | null,
): state is T & { providerSubscriptionId: string; endsAt: null } {
  return (
    state !== null &&
    state.providerSubscriptionId !== null &&
    state.endsAt === null
  );
}

function hasAccess(state: BillingState, now: Date): boolean {
  return state.endsAt === null || state.endsAt > now;
}

export function billingChange(
  current: BillingState | null,
  event: BillingEvent,
  boughtPlan: Plan | null,
  now: Date,
): BillingChange | null {
  if (event.kind === 'ignored') return null;

  if (event.kind === 'checkout_paid') {
    return boughtPlan ? { plan: boughtPlan, endsAt: null } : null;
  }

  if (event.kind === 'subscription_started') {
    if (!boughtPlan) return null;
    return {
      plan: boughtPlan,
      endsAt: null,
      providerSubscriptionId: event.subscriptionId,
      providerCustomerId: event.customerId,
    };
  }

  if (event.kind === 'payment_paid') {
    const plan = boughtPlan ?? current?.plan;
    const paidThrough = plan ? cycleEnd(plan, event.dueDate) : null;
    if (!plan || !paidThrough) return null;
    // Asaas reports one payment twice: the later notice must not revive a cancelled plan.
    if (
      current?.paidThrough != null &&
      current.providerSubscriptionId !== null &&
      paidThrough <= current.paidThrough
    ) {
      return null;
    }
    return {
      plan,
      endsAt: null,
      paidThrough,
      providerSubscriptionId: event.subscriptionId,
      providerCustomerId:
        event.customerId ?? current?.providerCustomerId ?? null,
    };
  }

  if (current?.providerSubscriptionId !== event.subscriptionId) return null;

  if (event.kind === 'payment_overdue') {
    const covered = cycleEnd(current.plan, event.dueDate);
    const alreadyPaid =
      current.paidThrough !== null &&
      covered !== null &&
      covered <= current.paidThrough;
    return alreadyPaid || current.endsAt !== null ? null : { endsAt: now };
  }

  if (event.kind === 'payment_reversed') {
    return hasAccess(current, now) ? { endsAt: now } : null;
  }

  return current.endsAt === null
    ? { endsAt: endOfAccess(now, current.paidThrough) }
    : null;
}
