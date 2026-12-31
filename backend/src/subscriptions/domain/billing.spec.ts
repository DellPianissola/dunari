import shared from '../../../../shared/plans.json';
import {
  billingChange,
  endOfAccess,
  isRenewing,
  paidThroughAfter,
  type BillingState,
} from './billing';
import { PLAN_CYCLE_MONTHS, type Plan } from './plans';

const NOW = new Date('2026-12-10T12:00:00.000Z');

function state(overrides: Partial<BillingState> = {}): BillingState {
  return {
    plan: 'MONTHLY',
    endsAt: null,
    paidThrough: new Date('2027-01-02T00:00:00.000Z'),
    providerSubscriptionId: 'sub_1',
    providerCustomerId: 'cus_1',
    ...overrides,
  };
}

describe('paidThroughAfter', () => {
  it.each(shared.paidThrough)(
    'covers the cycle of $plan from $dueDate until $until',
    ({ plan, dueDate, until }) => {
      const months = PLAN_CYCLE_MONTHS[plan as Plan] ?? 0;
      expect(paidThroughAfter(dueDate, months).toISOString()).toBe(
        `${until}T00:00:00.000Z`,
      );
    },
  );
});

describe('endOfAccess', () => {
  it('keeps what was paid for, and ends now when nothing is left', () => {
    const paid = new Date('2027-01-02T00:00:00.000Z');
    expect(endOfAccess(NOW, paid)).toEqual(paid);
    expect(endOfAccess(NOW, new Date('2026-12-01T00:00:00.000Z'))).toEqual(NOW);
    expect(endOfAccess(NOW, null)).toEqual(NOW);
  });
});

describe('isRenewing', () => {
  it('is true only for a provider subscription that has no end', () => {
    expect(isRenewing(state())).toBe(true);
    expect(isRenewing(state({ endsAt: NOW }))).toBe(false);
    expect(isRenewing(state({ providerSubscriptionId: null }))).toBe(false);
    expect(isRenewing(null)).toBe(false);
  });
});

describe('billingChange', () => {
  it('starts the bought plan when the checkout is paid', () => {
    expect(
      billingChange(
        null,
        { kind: 'checkout_paid', id: 'e1', checkoutId: 'c1' },
        'MONTHLY',
        NOW,
      ),
    ).toEqual({ plan: 'MONTHLY', endsAt: null });
  });

  it('records the provider subscription as soon as it starts, before any month is paid', () => {
    expect(
      billingChange(
        null,
        {
          kind: 'subscription_started',
          id: 'e0',
          checkoutId: 'c1',
          subscriptionId: 'sub_1',
          customerId: 'cus_1',
        },
        'MONTHLY',
        NOW,
      ),
    ).toEqual({
      plan: 'MONTHLY',
      endsAt: null,
      providerSubscriptionId: 'sub_1',
      providerCustomerId: 'cus_1',
    });
  });

  it('ends a plan whose first month was never paid', () => {
    expect(
      billingChange(
        state({ paidThrough: null }),
        {
          kind: 'payment_overdue',
          id: 'e0',
          subscriptionId: 'sub_1',
          dueDate: '2026-12-02',
        },
        null,
        NOW,
      ),
    ).toEqual({ endsAt: NOW });
  });

  it('records the provider subscription and the paid month on the first payment', () => {
    expect(
      billingChange(
        null,
        {
          kind: 'payment_paid',
          id: 'e1',
          subscriptionId: 'sub_1',
          customerId: 'cus_1',
          dueDate: '2026-12-02',
        },
        'MONTHLY',
        NOW,
      ),
    ).toEqual({
      plan: 'MONTHLY',
      endsAt: null,
      paidThrough: new Date('2027-01-02T00:00:00.000Z'),
      providerSubscriptionId: 'sub_1',
      providerCustomerId: 'cus_1',
    });
  });

  it('brings the plan back when an overdue month is paid', () => {
    const change = billingChange(
      state({ endsAt: NOW }),
      {
        kind: 'payment_paid',
        id: 'e2',
        subscriptionId: 'sub_1',
        customerId: null,
        dueDate: '2027-01-02',
      },
      null,
      NOW,
    );

    expect(change).toMatchObject({
      plan: 'MONTHLY',
      endsAt: null,
      paidThrough: new Date('2027-02-02T00:00:00.000Z'),
      providerCustomerId: 'cus_1',
    });
  });

  it('ignores the late notice of a subscription that another one replaced', () => {
    expect(
      billingChange(
        state({ providerSubscriptionId: 'sub_2' }),
        {
          kind: 'payment_paid',
          id: 'e9',
          subscriptionId: 'sub_1',
          customerId: 'cus_1',
          dueDate: '2026-12-02',
        },
        'MONTHLY',
        NOW,
      ),
    ).toBeNull();
  });

  it('moves to a second subscription whose payment covers a later month', () => {
    expect(
      billingChange(
        state(),
        {
          kind: 'payment_paid',
          id: 'e10',
          subscriptionId: 'sub_2',
          customerId: 'cus_1',
          dueDate: '2027-01-02',
        },
        'MONTHLY',
        NOW,
      ),
    ).toMatchObject({
      providerSubscriptionId: 'sub_2',
      paidThrough: new Date('2027-02-02T00:00:00.000Z'),
    });
  });

  it('ignores the second notice of a month that was already counted', () => {
    expect(
      billingChange(
        state({ endsAt: new Date('2027-01-02T00:00:00.000Z') }),
        {
          kind: 'payment_paid',
          id: 'e3',
          subscriptionId: 'sub_1',
          customerId: 'cus_1',
          dueDate: '2026-12-02',
        },
        null,
        NOW,
      ),
    ).toBeNull();
  });

  it('ends the plan at once when a month goes unpaid', () => {
    expect(
      billingChange(
        state(),
        {
          kind: 'payment_overdue',
          id: 'e4',
          subscriptionId: 'sub_1',
          dueDate: '2027-01-02',
        },
        null,
        NOW,
      ),
    ).toEqual({ endsAt: NOW });
  });

  it('ignores an overdue notice for a month that was paid', () => {
    expect(
      billingChange(
        state(),
        {
          kind: 'payment_overdue',
          id: 'e5',
          subscriptionId: 'sub_1',
          dueDate: '2026-12-02',
        },
        null,
        NOW,
      ),
    ).toBeNull();
  });

  it('covers a whole year when the yearly plan is paid', () => {
    expect(
      billingChange(
        null,
        {
          kind: 'payment_paid',
          id: 'e11',
          subscriptionId: 'sub_1',
          customerId: 'cus_1',
          dueDate: '2026-12-02',
        },
        'YEARLY',
        NOW,
      ),
    ).toMatchObject({
      plan: 'YEARLY',
      paidThrough: new Date('2027-12-02T00:00:00.000Z'),
    });
  });

  it('ignores an overdue notice inside a year that was paid', () => {
    expect(
      billingChange(
        state({
          plan: 'YEARLY',
          paidThrough: new Date('2027-12-02T00:00:00.000Z'),
        }),
        {
          kind: 'payment_overdue',
          id: 'e12',
          subscriptionId: 'sub_1',
          dueDate: '2026-12-02',
        },
        null,
        NOW,
      ),
    ).toBeNull();
  });

  it('ends the plan at once on a refund or a chargeback', () => {
    expect(
      billingChange(
        state(),
        { kind: 'payment_reversed', id: 'e6', subscriptionId: 'sub_1' },
        null,
        NOW,
      ),
    ).toEqual({ endsAt: NOW });
  });

  it('keeps the paid month when the subscription is cancelled', () => {
    expect(
      billingChange(
        state(),
        { kind: 'subscription_ended', id: 'e7', subscriptionId: 'sub_1' },
        null,
        NOW,
      ),
    ).toEqual({ endsAt: new Date('2027-01-02T00:00:00.000Z') });
  });

  it('leaves an end that is already set alone', () => {
    expect(
      billingChange(
        state({ endsAt: new Date('2027-01-02T00:00:00.000Z') }),
        { kind: 'subscription_ended', id: 'e8', subscriptionId: 'sub_1' },
        null,
        NOW,
      ),
    ).toBeNull();
  });

  it.each([
    'payment_overdue',
    'payment_reversed',
    'subscription_ended',
  ] as const)(
    'ignores a %s of a subscription that is not the current one',
    (kind) => {
      expect(
        billingChange(
          state(),
          { kind, id: 'e9', subscriptionId: 'sub_old', dueDate: '2027-01-02' },
          null,
          NOW,
        ),
      ).toBeNull();
    },
  );
});
