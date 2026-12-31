import type { Plan } from './domain/plans';

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export interface CheckoutOrder {
  userId: string;
  plan: Plan;
  priceCents: number;
  cycleMonths: number;
  firstChargeOn: string | null;
}

export interface Checkout {
  id: string;
  url: string;
}

export interface PaymentGateway {
  createCheckout(order: CheckoutOrder): Promise<Checkout | null>;
  checkoutOf(subscriptionId: string): Promise<string | null>;
  cancel(subscriptionId: string): Promise<void>;
}

export class NoPaymentGateway implements PaymentGateway {
  createCheckout(): Promise<Checkout | null> {
    return Promise.resolve(null);
  }

  checkoutOf(): Promise<string | null> {
    return Promise.resolve(null);
  }

  cancel(): Promise<void> {
    return Promise.resolve();
  }
}
