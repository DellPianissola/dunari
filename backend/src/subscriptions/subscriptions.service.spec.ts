import type { PrismaService } from '../prisma/prisma.service';
import { NoPaymentGateway, type PaymentGateway } from './payment-gateway';
import { SubscriptionsService } from './subscriptions.service';

const NOW = new Date('2026-12-10T12:00:00.000Z');
const PAID_THROUGH = new Date('2027-01-02T00:00:00.000Z');

function stored(overrides: object = {}) {
  return {
    plan: 'MONTHLY',
    endsAt: null,
    paidThrough: PAID_THROUGH,
    providerSubscriptionId: 'sub_1',
    ...overrides,
  };
}

function prismaWith(row: unknown, assistantAccess = false) {
  const upsert = jest.fn().mockResolvedValue(row);
  const update = jest.fn().mockResolvedValue(row);
  const createCheckout = jest.fn().mockResolvedValue({});
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue({ assistantAccess }) },
    subscription: {
      findUnique: jest.fn().mockResolvedValue(row),
      upsert,
      update,
    },
    subscriptionCheckout: { create: createCheckout },
  };
  return {
    prisma: prisma as unknown as PrismaService,
    upsert,
    update,
    createCheckout,
  };
}

function gatewayWith(overrides: Partial<PaymentGateway> = {}) {
  return {
    createCheckout: jest
      .fn()
      .mockResolvedValue({ id: 'chk_1', url: 'https://pay.test/chk_1' }),
    checkoutOf: jest.fn().mockResolvedValue(null),
    cancel: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('SubscriptionsService.get', () => {
  it('answers the free plan for a account with no subscription row', async () => {
    const { prisma } = prismaWith(null);
    const service = new SubscriptionsService(prisma, new NoPaymentGateway());

    await expect(service.get('u1', NOW)).resolves.toEqual({
      plan: 'FREE',
      endsAt: null,
      renews: false,
      courtesy: false,
    });
  });

  it('says a paid subscription renews', async () => {
    const { prisma } = prismaWith(stored());
    const service = new SubscriptionsService(prisma, gatewayWith());

    await expect(service.get('u1', NOW)).resolves.toEqual({
      plan: 'MONTHLY',
      endsAt: null,
      renews: true,
      courtesy: false,
    });
  });

  it('keeps the plan until the end of a cancelled subscription, and says when it ends', async () => {
    const { prisma } = prismaWith(stored({ endsAt: PAID_THROUGH }));
    const service = new SubscriptionsService(prisma, gatewayWith());

    await expect(service.get('u1', NOW)).resolves.toEqual({
      plan: 'MONTHLY',
      endsAt: PAID_THROUGH.toISOString(),
      renews: false,
      courtesy: false,
    });
  });

  it('answers the free plan once the subscription has ended', async () => {
    const { prisma } = prismaWith(
      stored({ endsAt: new Date('2026-12-01T00:00:00.000Z') }),
    );
    const service = new SubscriptionsService(prisma, gatewayWith());

    await expect(service.get('u1', NOW)).resolves.toEqual({
      plan: 'FREE',
      endsAt: null,
      renews: false,
      courtesy: false,
    });
  });

  it('says the Khazin is a courtesy on an account granted by hand with no plan', async () => {
    const { prisma } = prismaWith(null, true);
    const service = new SubscriptionsService(prisma, new NoPaymentGateway());

    await expect(service.get('u1', NOW)).resolves.toEqual({
      plan: 'FREE',
      endsAt: null,
      renews: false,
      courtesy: true,
    });
  });

  it('says nothing of the courtesy to who pays for the plan', async () => {
    const { prisma } = prismaWith(stored(), true);
    const service = new SubscriptionsService(prisma, gatewayWith());

    await expect(service.get('u1', NOW)).resolves.toMatchObject({
      plan: 'MONTHLY',
      courtesy: false,
    });
  });
});

describe('SubscriptionsService.checkout', () => {
  it('refuses while there is no payment gateway', async () => {
    const { prisma, createCheckout } = prismaWith(null);
    const service = new SubscriptionsService(prisma, new NoPaymentGateway());

    await expect(service.checkout('u1', 'MONTHLY')).rejects.toThrow(
      'ainda não está disponível',
    );
    expect(createCheckout).not.toHaveBeenCalled();
  });

  it('refuses the free plan, which has no price, without asking the gateway', async () => {
    const { prisma } = prismaWith(null);
    const gateway = gatewayWith();
    const service = new SubscriptionsService(prisma, gateway);

    await expect(service.checkout('u1', 'FREE')).rejects.toThrow(
      'não está à venda',
    );
    expect(gateway.createCheckout).not.toHaveBeenCalled();
  });

  it('refuses a second subscription while one renews', async () => {
    const { prisma } = prismaWith(stored());
    const gateway = gatewayWith();
    const service = new SubscriptionsService(prisma, gateway);

    await expect(service.checkout('u1', 'MONTHLY')).rejects.toThrow(
      'já tem uma assinatura ativa',
    );
    expect(gateway.createCheckout).not.toHaveBeenCalled();
  });

  it('remembers who opened the checkout and hands back its address', async () => {
    const { prisma, createCheckout } = prismaWith(null);
    const gateway = gatewayWith();
    const service = new SubscriptionsService(prisma, gateway);

    await expect(service.checkout('u1', 'MONTHLY')).resolves.toEqual({
      url: 'https://pay.test/chk_1',
    });
    expect(gateway.createCheckout).toHaveBeenCalledWith({
      userId: 'u1',
      plan: 'MONTHLY',
      priceCents: 590,
      cycleMonths: 1,
      firstChargeOn: null,
    });
    expect(createCheckout).toHaveBeenCalledWith({
      data: { providerCheckoutId: 'chk_1', userId: 'u1', plan: 'MONTHLY' },
    });
  });
});

describe('SubscriptionsService.checkout when the record fails', () => {
  it('tries once more before giving up, so a paid checkout is not left without a buyer', async () => {
    const { prisma, createCheckout } = prismaWith(null);
    createCheckout.mockRejectedValueOnce(new Error('down'));
    const service = new SubscriptionsService(prisma, gatewayWith());

    await expect(service.checkout('u1', 'MONTHLY')).resolves.toEqual({
      url: 'https://pay.test/chk_1',
    });
    expect(createCheckout).toHaveBeenCalledTimes(2);
  });

  it('fails when the record cannot be written at all', async () => {
    const { prisma, createCheckout } = prismaWith(null);
    createCheckout.mockRejectedValue(new Error('down'));
    const service = new SubscriptionsService(prisma, gatewayWith());

    await expect(service.checkout('u1', 'MONTHLY')).rejects.toThrow('down');
  });
});

describe('SubscriptionsService.checkout inside a paid month', () => {
  it('charges from the day the paid month ends, not again today', async () => {
    const { prisma } = prismaWith(stored({ endsAt: PAID_THROUGH }));
    const gateway = gatewayWith();
    const service = new SubscriptionsService(prisma, gateway);

    await service.checkout('u1', 'MONTHLY', NOW);

    expect(gateway.createCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ firstChargeOn: '2027-01-02' }),
    );
  });

  it('charges today once the plan was taken back, whatever had been paid', async () => {
    const { prisma } = prismaWith(
      stored({ endsAt: new Date('2026-12-05T00:00:00.000Z') }),
    );
    const gateway = gatewayWith();
    const service = new SubscriptionsService(prisma, gateway);

    await service.checkout('u1', 'MONTHLY', NOW);

    expect(gateway.createCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ firstChargeOn: null }),
    );
  });
});

describe('SubscriptionsService.cancel', () => {
  it('cancels at the provider and keeps the plan until what was paid for', async () => {
    const { prisma, update } = prismaWith(stored());
    const gateway = gatewayWith();
    const service = new SubscriptionsService(prisma, gateway);

    await service.cancel('u1', NOW);

    expect(gateway.cancel).toHaveBeenCalledWith('sub_1');
    expect(update).toHaveBeenCalledWith({
      where: { userId: 'u1' },
      data: { endsAt: PAID_THROUGH },
    });
  });

  it('leaves the subscription whole when the provider fails', async () => {
    const { prisma, update } = prismaWith(stored());
    const gateway = gatewayWith({
      cancel: jest.fn().mockRejectedValue(new Error('Asaas HTTP 500')),
    });
    const service = new SubscriptionsService(prisma, gateway);

    await expect(service.cancel('u1', NOW)).rejects.toThrow('fora do ar');
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    ['no subscription', null],
    [
      'a plan with no provider behind it',
      stored({ providerSubscriptionId: null }),
    ],
    ['one already cancelled', stored({ endsAt: PAID_THROUGH })],
  ])('refuses with %s', async (_case, row) => {
    const { prisma } = prismaWith(row);
    const gateway = gatewayWith();
    const service = new SubscriptionsService(prisma, gateway);

    await expect(service.cancel('u1', NOW)).rejects.toThrow(
      'não tem uma assinatura ativa',
    );
    expect(gateway.cancel).not.toHaveBeenCalled();
  });
});

describe('SubscriptionsService.checkout of the yearly plan', () => {
  it('asks the gateway for one charge a year', async () => {
    const { prisma } = prismaWith(null);
    const gateway = gatewayWith();
    const service = new SubscriptionsService(prisma, gateway);

    await service.checkout('u1', 'YEARLY', NOW);

    expect(gateway.createCheckout).toHaveBeenCalledWith({
      userId: 'u1',
      plan: 'YEARLY',
      priceCents: 4990,
      cycleMonths: 12,
      firstChargeOn: null,
    });
  });
});

describe('SubscriptionsService.checkout when the provider fails', () => {
  it('answers that the payment is out, in words for the person, and records nothing', async () => {
    const { prisma, createCheckout } = prismaWith(null);
    const gateway = gatewayWith({
      createCheckout: jest.fn().mockRejectedValue(new Error('Asaas HTTP 500')),
    });
    const service = new SubscriptionsService(prisma, gateway);

    await expect(service.checkout('u1', 'MONTHLY')).rejects.toMatchObject({
      status: 503,
      message: 'O pagamento está fora do ar. Tente de novo em instantes.',
    });
    expect(createCheckout).not.toHaveBeenCalled();
  });
});
