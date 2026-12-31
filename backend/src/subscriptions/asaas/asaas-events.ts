import type { BillingEvent } from '../domain/billing';

export const ASAAS_TOKEN_HEADER = 'asaas-access-token';

const PAID = new Set(['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED']);
const REVERSED = new Set(['PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED']);
const ENDED = new Set(['SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED']);
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

export function billingEventOf(body: unknown): BillingEvent | null {
  const envelope = record(body);
  const id = text(envelope?.id);
  const event = text(envelope?.event);
  if (!envelope || !id || !event) return null;
  const ignored: BillingEvent = { kind: 'ignored', id };

  if (event === 'CHECKOUT_PAID') {
    const checkoutId = text(record(envelope.checkout)?.id);
    return checkoutId ? { kind: 'checkout_paid', id, checkoutId } : ignored;
  }

  if (event === 'SUBSCRIPTION_CREATED') {
    const subscription = record(envelope.subscription);
    const subscriptionId = text(subscription?.id);
    const checkoutId = text(subscription?.checkoutSession);
    return subscriptionId && checkoutId
      ? {
          kind: 'subscription_started',
          id,
          checkoutId,
          subscriptionId,
          customerId: text(subscription?.customer),
        }
      : ignored;
  }

  if (ENDED.has(event)) {
    const subscriptionId = text(record(envelope.subscription)?.id);
    return subscriptionId
      ? { kind: 'subscription_ended', id, subscriptionId }
      : ignored;
  }

  const payment = record(envelope.payment);
  const subscriptionId = text(payment?.subscription);
  if (!payment || !subscriptionId) return ignored;

  if (REVERSED.has(event)) {
    return { kind: 'payment_reversed', id, subscriptionId };
  }

  const dueDate = text(payment.dueDate);
  if (!dueDate || !DATE_ONLY.test(dueDate)) return ignored;
  if (PAID.has(event)) {
    return {
      kind: 'payment_paid',
      id,
      subscriptionId,
      customerId: text(payment.customer),
      dueDate,
    };
  }
  if (event === 'PAYMENT_OVERDUE') {
    return { kind: 'payment_overdue', id, subscriptionId, dueDate };
  }
  return ignored;
}
