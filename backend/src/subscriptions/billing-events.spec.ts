import type { PrismaService } from '../prisma/prisma.service';
import { BillingEvents } from './billing-events';
import type { BillingEvent } from './domain/billing';

const NOW = new Date('2026-12-10T12:00:00.000Z');

const PAID: BillingEvent = {
  kind: 'payment_paid',
  id: 'evt_1',
  subscriptionId: 'sub_1',
  customerId: 'cus_1',
  dueDate: '2026-12-02',
};

interface Rows {
  bySubscription?: { userId: string } | null;
  current?: object | null;
  checkout?: { userId: string | null; plan: string } | null;
  fresh?: boolean;
}

function build(rows: Rows, checkoutOf: string | null = null) {
  const upsert = jest.fn().mockResolvedValue({});
  const findUnique = jest.fn(
    ({ where }: { where: { providerSubscriptionId?: string } }) =>
      Promise.resolve(
        where.providerSubscriptionId !== undefined
          ? (rows.bySubscription ?? null)
          : (rows.current ?? null),
      ),
  );
  const tx = {
    paymentEvent: {
      createMany: jest
        .fn()
        .mockResolvedValue({ count: rows.fresh === false ? 0 : 1 }),
    },
    subscription: { findUnique, upsert },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  const prisma = {
    subscription: { findUnique },
    subscriptionCheckout: {
      findUnique: jest.fn().mockResolvedValue(rows.checkout ?? null),
    },
    $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
  } as unknown as PrismaService;
  const gateway = {
    createCheckout: jest.fn(),
    checkoutOf: jest.fn().mockResolvedValue(checkoutOf),
    cancel: jest.fn().mockResolvedValue(undefined),
  };
  return {
    events: new BillingEvents(prisma, gateway),
    upsert,
    gateway,
    tx,
  };
}

describe('BillingEvents.apply', () => {
  it('starts the plan of whoever opened the checkout the first payment came from', async () => {
    const { events, upsert, gateway } = build(
      { checkout: { userId: 'n1', plan: 'MONTHLY' } },
      'chk_1',
    );

    await events.apply(PAID, NOW);

    expect(gateway.checkoutOf).toHaveBeenCalledWith('sub_1');
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'n1' },
        create: expect.objectContaining({
          userId: 'n1',
          plan: 'MONTHLY',
          providerSubscriptionId: 'sub_1',
          paidThrough: new Date('2027-01-02T00:00:00.000Z'),
        }) as unknown,
      }),
    );
  });

  it('does nothing with an event it has already applied', async () => {
    const { events, upsert } = build({
      bySubscription: { userId: 'n1' },
      fresh: false,
    });

    await events.apply(PAID, NOW);

    expect(upsert).not.toHaveBeenCalled();
  });

  it('ends the plan of the subscription that went unpaid', async () => {
    const { events, upsert } = build({
      bySubscription: { userId: 'n1' },
      current: {
        plan: 'MONTHLY',
        endsAt: null,
        paidThrough: new Date('2026-12-02T00:00:00.000Z'),
        providerSubscriptionId: 'sub_1',
        providerCustomerId: 'cus_1',
      },
    });

    await events.apply(
      {
        kind: 'payment_overdue',
        id: 'evt_2',
        subscriptionId: 'sub_1',
        dueDate: '2026-12-02',
      },
      NOW,
    );

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { endsAt: NOW } }),
    );
  });

  it('cancels at the provider the subscription a new one replaced', async () => {
    const { events, gateway } = build(
      {
        checkout: { userId: 'n1', plan: 'MONTHLY' },
        current: {
          plan: 'MONTHLY',
          endsAt: null,
          paidThrough: new Date('2026-12-20T00:00:00.000Z'),
          providerSubscriptionId: 'sub_old',
          providerCustomerId: 'cus_1',
        },
      },
      'chk_1',
    );

    await events.apply(PAID, NOW);

    expect(gateway.cancel).toHaveBeenCalledWith('sub_old');
  });

  it('cancels at the provider what was paid by an account that no longer exists', async () => {
    const { events, upsert, gateway } = build(
      { checkout: { userId: null, plan: 'YEARLY' } },
      'chk_1',
    );

    await events.apply(PAID, NOW);

    expect(gateway.cancel).toHaveBeenCalledWith('sub_1');
    expect(upsert).not.toHaveBeenCalled();
  });

  it('accepts an event that matches nobody, so the provider stops resending it', async () => {
    const { events, upsert, tx } = build({});

    await expect(events.apply(PAID, NOW)).resolves.toBeUndefined();
    expect(tx.paymentEvent.createMany).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });

  it('skips what the provider reports and the app does not act on', async () => {
    const { events, tx } = build({});

    await events.apply({ kind: 'ignored', id: 'evt_9' }, NOW);

    expect(tx.paymentEvent.createMany).not.toHaveBeenCalled();
  });
});
