import { billingEventOf } from './asaas-events';

function payment(event: string, extra: object = {}) {
  return {
    id: 'evt_1',
    event,
    dateCreated: '2026-12-02 10:00:00',
    payment: {
      id: 'pay_1',
      customer: 'cus_1',
      subscription: 'sub_1',
      dueDate: '2026-12-02',
      ...extra,
    },
  };
}

describe('billingEventOf', () => {
  it.each(['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'])(
    'reads %s as a paid month',
    (event) => {
      expect(billingEventOf(payment(event))).toEqual({
        kind: 'payment_paid',
        id: 'evt_1',
        subscriptionId: 'sub_1',
        customerId: 'cus_1',
        dueDate: '2026-12-02',
      });
    },
  );

  it('reads an overdue charge with the month it was for', () => {
    expect(billingEventOf(payment('PAYMENT_OVERDUE'))).toEqual({
      kind: 'payment_overdue',
      id: 'evt_1',
      subscriptionId: 'sub_1',
      dueDate: '2026-12-02',
    });
  });

  it.each(['PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED'])(
    'reads %s as money taken back',
    (event) => {
      expect(billingEventOf(payment(event))).toEqual({
        kind: 'payment_reversed',
        id: 'evt_1',
        subscriptionId: 'sub_1',
      });
    },
  );

  it.each(['SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED'])(
    'reads %s as the end of the subscription',
    (event) => {
      expect(
        billingEventOf({ id: 'evt_2', event, subscription: { id: 'sub_1' } }),
      ).toEqual({
        kind: 'subscription_ended',
        id: 'evt_2',
        subscriptionId: 'sub_1',
      });
    },
  );

  it('reads a new subscription with the checkout it came from', () => {
    expect(
      billingEventOf({
        id: 'evt_4',
        event: 'SUBSCRIPTION_CREATED',
        subscription: {
          id: 'sub_1',
          customer: 'cus_1',
          checkoutSession: 'chk_1',
        },
      }),
    ).toEqual({
      kind: 'subscription_started',
      id: 'evt_4',
      checkoutId: 'chk_1',
      subscriptionId: 'sub_1',
      customerId: 'cus_1',
    });
  });

  it('does nothing with a subscription that came from no checkout', () => {
    expect(
      billingEventOf({
        id: 'evt_1',
        event: 'SUBSCRIPTION_CREATED',
        subscription: { id: 'sub_1', checkoutSession: null },
      }),
    ).toEqual({ kind: 'ignored', id: 'evt_1' });
  });

  it('reads a paid checkout', () => {
    expect(
      billingEventOf({
        id: 'evt_3',
        event: 'CHECKOUT_PAID',
        checkout: { id: 'chk_1' },
      }),
    ).toEqual({ kind: 'checkout_paid', id: 'evt_3', checkoutId: 'chk_1' });
  });

  it.each([
    ['an event it does not act on', payment('PAYMENT_CREATED')],
    [
      'a charge outside any subscription',
      payment('PAYMENT_CONFIRMED', { subscription: null }),
    ],
    [
      'a due date it cannot read',
      payment('PAYMENT_CONFIRMED', { dueDate: '02/12/2026' }),
    ],
  ])('keeps the id of %s and does nothing with it', (_case, body) => {
    expect(billingEventOf(body)).toEqual({ kind: 'ignored', id: 'evt_1' });
  });

  it.each([null, 'texto', {}, { id: 'evt_1' }, { event: 'PAYMENT_CONFIRMED' }])(
    'refuses %p, which is not an event',
    (body) => {
      expect(billingEventOf(body)).toBeNull();
    },
  );
});
