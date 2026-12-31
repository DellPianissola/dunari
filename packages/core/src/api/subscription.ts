import type {
  CheckoutPayload,
  CheckoutView,
  Plan,
  SubscriptionView,
} from '@dunari/contracts/subscription';
import { api } from './client';

export type * from '@dunari/contracts/subscription';

export function getMySubscription(): Promise<SubscriptionView> {
  return api('/subscription');
}

export function startCheckout(plan: Plan): Promise<CheckoutView> {
  return api('/subscription/checkout', {
    method: 'POST',
    body: { plan } satisfies CheckoutPayload,
  });
}

export function cancelMySubscription(): Promise<SubscriptionView> {
  return api('/subscription', { method: 'DELETE' });
}
