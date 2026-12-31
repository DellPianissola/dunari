import request from 'supertest';
import {
  ASSISTANT_MODEL,
  type AssistantModel,
} from '../src/assistant/assistant-model';
import { CONSENT_REQUIRED } from '../src/assistant/messages';
import { NOT_ENTITLED } from '../src/entitlements/entitlement.guard';
import { ASAAS_TOKEN_HEADER } from '../src/subscriptions/asaas/asaas-events';
import type {
  Checkout,
  PaymentGateway,
} from '../src/subscriptions/payment-gateway';
import { PAYMENT_GATEWAY } from '../src/subscriptions/payment-gateway';
import { CANCEL_SUBSCRIPTION_FIRST } from '../src/subscriptions/subscriptions-closure';
import { bearer, PASSWORD, registerUser, type TestUser } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';

const WEBHOOK_TOKEN = 'e2e-webhook-token';
const FREE = { plan: 'FREE', endsAt: null, renews: false, courtesy: false };
const MESSAGES = [{ role: 'user', content: 'Onde gastei mais?' }];
const READY_MODEL: AssistantModel = {
  ready: true,
  reply: () => Promise.reject(new Error('not asked in these tests')),
};

class RecordingGateway implements PaymentGateway {
  readonly cancelled: string[] = [];
  private checkouts = 0;
  private readonly checkoutOfSubscription = new Map<string, string>();

  createCheckout(): Promise<Checkout> {
    const id = `chk_${++this.checkouts}_${Date.now()}`;
    return Promise.resolve({ id, url: `https://pay.test/${id}` });
  }

  paidWith(checkoutId: string): string {
    const subscriptionId = `sub_${checkoutId}`;
    this.checkoutOfSubscription.set(subscriptionId, checkoutId);
    return subscriptionId;
  }

  checkoutOf(subscriptionId: string): Promise<string | null> {
    return Promise.resolve(
      this.checkoutOfSubscription.get(subscriptionId) ?? null,
    );
  }

  cancel(subscriptionId: string): Promise<void> {
    this.cancelled.push(subscriptionId);
    return Promise.resolve();
  }
}

describe('subscription (e2e)', () => {
  let context: TestContext;
  const gateway = new RecordingGateway();
  let events = 0;
  const stamp = Date.now();
  const server = () => context.app.getHttpServer();

  const subscriptionOf = (user: TestUser) =>
    request(server()).get('/subscription').set('Authorization', bearer(user));

  const checkout = (user: TestUser, plan: string) =>
    request(server())
      .post('/subscription/checkout')
      .set('Authorization', bearer(user))
      .send({ plan });

  const cancel = (user: TestUser) =>
    request(server())
      .delete('/subscription')
      .set('Authorization', bearer(user));

  const notice = (body: object, token = WEBHOOK_TOKEN) =>
    request(server())
      .post('/subscription/webhooks/asaas')
      .set(ASAAS_TOKEN_HEADER, token)
      .send({ id: `evt_${++events}_${stamp}`, ...body });

  const paymentNotice = (
    event: string,
    subscription: string,
    dueDate: string,
  ) =>
    notice({
      event,
      payment: { id: 'pay_1', customer: 'cus_1', subscription, dueDate },
    });

  async function subscribe(
    user: TestUser,
    dueDate: string,
    plan = 'MONTHLY',
  ): Promise<string> {
    const res = await checkout(user, plan).expect(200);
    const { url } = res.body as { url: string };
    const subscriptionId = gateway.paidWith(url.split('/').pop() ?? '');
    await paymentNotice('PAYMENT_CONFIRMED', subscriptionId, dueDate).expect(
      200,
    );
    return subscriptionId;
  }

  function monthsFromToday(months: number): string {
    const day = new Date();
    day.setUTCDate(1);
    day.setUTCMonth(day.getUTCMonth() + months);
    return day.toISOString().slice(0, 10);
  }

  const ask = (user: TestUser) =>
    request(server())
      .post(`/spaces/${user.spaceId}/assistant/messages`)
      .set('Authorization', bearer(user))
      .send({ messages: MESSAGES });

  beforeAll(async () => {
    process.env.ASAAS_WEBHOOK_TOKEN = WEBHOOK_TOKEN;
    context = await createTestApp((builder) =>
      builder
        .overrideProvider(PAYMENT_GATEWAY)
        .useValue(gateway)
        .overrideProvider(ASSISTANT_MODEL)
        .useValue(READY_MODEL),
    );
  });

  afterAll(() => context.app.close());

  it('starts every account on the free plan', async () => {
    const user = await registerUser(context.app);

    expect((await subscriptionOf(user).expect(200)).body).toEqual(FREE);
  });

  it('says the Khazin is a courtesy on an account granted by hand', async () => {
    const user = await registerUser(context.app);
    await context.prisma.user.update({
      where: { id: user.id },
      data: { assistantAccess: true },
    });

    expect((await subscriptionOf(user).expect(200)).body).toEqual({
      ...FREE,
      courtesy: true,
    });
  });

  it('refuses a checkout of a plan that is not for sale or does not exist (400)', async () => {
    const user = await registerUser(context.app);

    await checkout(user, 'FREE').expect(400);
    await checkout(user, 'GOLD').expect(400);
  });

  it('refuses a payment notice without the token of the provider (401)', async () => {
    await notice({ event: 'PAYMENT_CONFIRMED' }, 'wrong-token').expect(401);
    await request(server())
      .post('/subscription/webhooks/asaas')
      .send({ id: 'evt_x', event: 'PAYMENT_CONFIRMED' })
      .expect(401);
  });

  it('refuses a body that is not a payment notice (400)', async () => {
    await notice({}).expect(400);
  });

  it('starts the plan when the checkout is paid, and counts one notice once', async () => {
    const user = await registerUser(context.app);

    const subscriptionId = await subscribe(user, monthsFromToday(0));

    expect((await subscriptionOf(user).expect(200)).body).toEqual({
      plan: 'MONTHLY',
      endsAt: null,
      renews: true,
      courtesy: false,
    });
    await checkout(user, 'YEARLY').expect(409);

    const repeated = {
      id: `evt_repeated_${stamp}`,
      event: 'PAYMENT_OVERDUE',
      payment: { subscription: subscriptionId, dueDate: monthsFromToday(1) },
    };
    const send = () =>
      request(server())
        .post('/subscription/webhooks/asaas')
        .set(ASAAS_TOKEN_HEADER, WEBHOOK_TOKEN)
        .send(repeated)
        .expect(200);
    await send();
    await context.prisma.subscription.update({
      where: { userId: user.id },
      data: { endsAt: null },
    });
    await send();
    expect((await subscriptionOf(user).expect(200)).body).toMatchObject({
      plan: 'MONTHLY',
      renews: true,
    });
  });

  it('covers a year when the yearly plan is paid', async () => {
    const user = await registerUser(context.app);

    await subscribe(user, monthsFromToday(0), 'YEARLY');

    expect((await subscriptionOf(user).expect(200)).body).toEqual({
      plan: 'YEARLY',
      endsAt: null,
      renews: true,
      courtesy: false,
    });
    const stored = await context.prisma.subscription.findUniqueOrThrow({
      where: { userId: user.id },
    });
    expect(stored.paidThrough?.toISOString().slice(0, 10)).toBe(
      monthsFromToday(12),
    );
  });

  it('opens the guide to who pays, and closes it when the month goes unpaid', async () => {
    const user = await registerUser(context.app);
    const refusal = async () =>
      ((await ask(user).expect(403)).body as { message: string }).message;
    expect(await refusal()).toBe(NOT_ENTITLED);

    const subscriptionId = await subscribe(user, monthsFromToday(0));
    expect(await refusal()).toBe(CONSENT_REQUIRED);

    await paymentNotice(
      'PAYMENT_OVERDUE',
      subscriptionId,
      monthsFromToday(1),
    ).expect(200);
    expect((await subscriptionOf(user).expect(200)).body).toEqual(FREE);
    expect(await refusal()).toBe(NOT_ENTITLED);

    await paymentNotice(
      'PAYMENT_RECEIVED',
      subscriptionId,
      monthsFromToday(1),
    ).expect(200);
    expect((await subscriptionOf(user).expect(200)).body).toMatchObject({
      plan: 'MONTHLY',
      renews: true,
    });
  });

  it('cancels at the provider and keeps the plan until the end of what was paid', async () => {
    const user = await registerUser(context.app);
    const subscriptionId = await subscribe(user, monthsFromToday(1));

    const res = await cancel(user).expect(200);

    expect(gateway.cancelled).toContain(subscriptionId);
    expect(res.body).toMatchObject({ plan: 'MONTHLY', renews: false });
    expect(typeof (res.body as { endsAt: unknown }).endsAt).toBe('string');
    await cancel(user).expect(409);
    await notice({
      event: 'SUBSCRIPTION_DELETED',
      subscription: { id: subscriptionId },
    }).expect(200);
    expect((await subscriptionOf(user).expect(200)).body).toMatchObject({
      plan: 'MONTHLY',
      renews: false,
    });
  });

  it('lets a subscription be cancelled from the moment it starts, before the first charge', async () => {
    const user = await registerUser(context.app);
    const opened = await checkout(user, 'MONTHLY').expect(200);
    const checkoutId = (opened.body as { url: string }).url.split('/').pop();

    await notice({
      event: 'SUBSCRIPTION_CREATED',
      subscription: {
        id: `sub_started_${stamp}`,
        customer: 'cus_1',
        checkoutSession: checkoutId,
      },
    }).expect(200);

    expect((await subscriptionOf(user).expect(200)).body).toMatchObject({
      plan: 'MONTHLY',
      renews: true,
    });
    await cancel(user).expect(200);
    expect(gateway.cancelled).toContain(`sub_started_${stamp}`);
    expect((await subscriptionOf(user).expect(200)).body).toEqual(FREE);
  });

  it('answers 409 to a cancel with nothing to cancel', async () => {
    await cancel(await registerUser(context.app)).expect(409);
  });

  it('keeps the subscription of one account out of reach of another', async () => {
    const [payer, other] = [
      await registerUser(context.app),
      await registerUser(context.app),
    ];
    await subscribe(payer, monthsFromToday(0));

    expect((await subscriptionOf(other).expect(200)).body).toEqual(FREE);
    await cancel(other).expect(409);
    expect((await subscriptionOf(payer).expect(200)).body).toMatchObject({
      renews: true,
    });
  });

  it('cancels at the provider a checkout paid after its account was deleted', async () => {
    const user = await registerUser(context.app);
    const opened = await checkout(user, 'MONTHLY').expect(200);
    const checkoutId = (opened.body as { url: string }).url.split('/').pop();
    await request(server())
      .delete('/auth/me')
      .set('Authorization', bearer(user))
      .send({ password: PASSWORD })
      .expect((res) => expect(res.status).toBeLessThan(300));

    const subscriptionId = gateway.paidWith(checkoutId ?? '');
    await paymentNotice(
      'PAYMENT_CONFIRMED',
      subscriptionId,
      monthsFromToday(0),
    ).expect(200);

    expect(gateway.cancelled).toContain(subscriptionId);
    expect(
      await context.prisma.subscription.count({
        where: { providerSubscriptionId: subscriptionId },
      }),
    ).toBe(0);
  });

  it('refuses to delete the account while the subscription renews, and deletes it once cancelled', async () => {
    const user = await registerUser(context.app);
    await subscribe(user, monthsFromToday(0));
    const deleteAccount = () =>
      request(server())
        .delete('/auth/me')
        .set('Authorization', bearer(user))
        .send({ password: PASSWORD });

    const refused = await deleteAccount().expect(409);
    expect((refused.body as { message: string }).message).toBe(
      CANCEL_SUBSCRIPTION_FIRST,
    );

    await cancel(user).expect(200);
    const gone = await deleteAccount();
    expect(gone.status).toBeLessThan(300);
    expect(
      await context.prisma.subscription.count({ where: { userId: user.id } }),
    ).toBe(0);
  });
});

describe('subscription with no payment provider (e2e)', () => {
  let context: TestContext;

  beforeAll(async () => {
    delete process.env.ASAAS_API_KEY;
    context = await createTestApp();
  });

  afterAll(() => context.app.close());

  it('answers 409 to a checkout', async () => {
    const user = await registerUser(context.app);

    await request(context.app.getHttpServer())
      .post('/subscription/checkout')
      .set('Authorization', bearer(user))
      .send({ plan: 'MONTHLY' })
      .expect(409);
  });
});
