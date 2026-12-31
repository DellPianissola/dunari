export type Plan = 'FREE' | 'MONTHLY' | 'YEARLY';

export interface SubscriptionView {
  plan: Plan;
  endsAt: string | null;
  renews: boolean;
  courtesy: boolean;
}

export interface CheckoutPayload {
  plan: Plan;
}

export interface CheckoutView {
  url: string;
}
