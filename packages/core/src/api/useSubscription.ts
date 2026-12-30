import { useCallback, useEffect, useRef, useState } from 'react';
import { PAYMENT_WAIT } from '../lib/plans';
import { onWake } from '../runtime';
import { errorMessage } from './client';
import {
  cancelMySubscription,
  getMySubscription,
  startCheckout,
  type Plan,
  type SubscriptionView,
} from './subscription';
import { useRequest } from './useRequest';

export interface PaymentWindow {
  go(url: string): void;
  abandon(): void;
}

export interface SubscriptionActions {
  subscription: SubscriptionView | null;
  busy: boolean;
  error: string | null;
  waiting: boolean;
  reload(): void;
  subscribe(plan: Plan): void;
  cancel(): void;
}

interface Options {
  openPayment?: () => PaymentWindow;
  awaitingPayment?: boolean;
  onPaid?: () => void;
}

export function useSubscription({
  openPayment,
  awaitingPayment = false,
  onPaid,
}: Options = {}): SubscriptionActions {
  const [subscription, setSubscription] = useState<SubscriptionView | null>(
    null,
  );
  const [awaiting, setAwaiting] = useState(awaitingPayment);
  const [unread, setUnread] = useState<string | null>(null);
  const { busy, error, run } = useRequest();
  const paid = useRef(onPaid);
  paid.current = onPaid;
  const renews = subscription?.renews === true;
  const waiting = awaiting && !renews;

  const load = useCallback(
    () =>
      getMySubscription()
        .then((loaded) => {
          setSubscription(loaded);
          setUnread(null);
        })
        .catch((failure: unknown) => setUnread(errorMessage(failure))),
    [],
  );

  useEffect(() => {
    void load();
    return onWake(() => void load());
  }, [load]);

  useEffect(() => {
    if (!waiting) return;
    const poll = setInterval(() => void load(), PAYMENT_WAIT.everyMs);
    const giveUp = setTimeout(() => setAwaiting(false), PAYMENT_WAIT.forMs);
    return () => {
      clearInterval(poll);
      clearTimeout(giveUp);
    };
  }, [waiting, load]);

  useEffect(() => {
    if (!awaiting || !renews) return;
    setAwaiting(false);
    paid.current?.();
  }, [awaiting, renews]);

  return {
    subscription,
    busy,
    error: error ?? (subscription ? null : unread),
    waiting,
    reload: () => void load(),
    // The window opens in the click itself: a browser blocks one opened after the request.
    subscribe: (plan) => {
      const target = openPayment?.();
      void run(
        () => startCheckout(plan),
        ({ url }) => {
          target?.go(url);
          setAwaiting(true);
        },
      ).then((opened) => {
        if (!opened) target?.abandon();
      });
    },
    cancel: () => void run(cancelMySubscription, setSubscription),
  };
}
