import { asaasCycle, AsaasPaymentGateway } from './asaas.gateway';

const ENV = {
  ASAAS_API_URL: 'https://asaas.test/v3/',
  ASAAS_API_KEY: 'key',
  WEB_PUBLIC_URL: 'https://dunari.test',
};

function answering(status: number, body: unknown) {
  const fetchMock = jest.fn().mockResolvedValue({
    status,
    ok: status < 400,
    json: () => Promise.resolve(body),
  });
  global.fetch = fetchMock;
  return fetchMock;
}

function sent(fetchMock: jest.Mock) {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return {
    url,
    method: init.method,
    body: init.body ? (JSON.parse(init.body as string) as unknown) : undefined,
  };
}

describe('AsaasPaymentGateway', () => {
  const realFetch = global.fetch;
  const realEnv = { ...process.env };

  beforeEach(() => Object.assign(process.env, ENV));
  afterEach(() => {
    global.fetch = realFetch;
    process.env = { ...realEnv };
  });

  it('opens a recurring card checkout, yearly for the yearly plan, in reais', async () => {
    const fetchMock = answering(200, { id: 'chk_1', link: 'https://pay/1' });

    const checkout = await new AsaasPaymentGateway().createCheckout({
      userId: 'u1',
      plan: 'YEARLY',
      priceCents: 4990,
      cycleMonths: 12,
      firstChargeOn: '2027-01-02',
    });

    expect(checkout).toEqual({ id: 'chk_1', url: 'https://pay/1' });
    expect(sent(fetchMock)).toMatchObject({
      url: 'https://asaas.test/v3/checkouts',
      method: 'POST',
      body: {
        billingTypes: ['CREDIT_CARD'],
        chargeTypes: ['RECURRENT'],
        externalReference: 'u1',
        callback: {
          successUrl: 'https://dunari.test/?assinatura=paga',
          cancelUrl: 'https://dunari.test/?assinatura=aberta',
        },
        items: [{ quantity: 1, value: 49.9 }],
        subscription: { cycle: 'YEARLY', nextDueDate: '2027-01-02' },
      },
    });
  });

  it('answers no checkout for a subscription the provider does not know', async () => {
    answering(404, {});

    await expect(
      new AsaasPaymentGateway().checkoutOf('sub_1'),
    ).resolves.toBeNull();
  });

  it('fails a refused request with the status, and the reasons of the provider', async () => {
    answering(400, { errors: [{ description: 'Cartão recusado.' }] });

    await expect(new AsaasPaymentGateway().cancel('sub_1')).rejects.toThrow(
      'Asaas HTTP 400: Cartão recusado.',
    );
  });
});

describe('asaasCycle', () => {
  it('names the cycle of one month and of twelve, and refuses any other', () => {
    expect(asaasCycle(1)).toBe('MONTHLY');
    expect(asaasCycle(12)).toBe('YEARLY');
    expect(() => asaasCycle(6)).toThrow();
  });
});
