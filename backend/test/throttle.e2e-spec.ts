import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TOO_MANY_ATTEMPTS } from '../src/auth/messages';
import { bearer, PASSWORD, registerUser } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';
import { redeemInvite } from './space-helper';

const IP_LIMIT = 6;
const ACCOUNT_LIMIT = 2;

describe('auth rate limit', () => {
  let context: TestContext;
  const server = () => context.app.getHttpServer();
  const email = () => `${randomUUID()}@dunari.test`;
  const login = (address: string) =>
    request(server())
      .post('/auth/login')
      .send({ email: address, password: PASSWORD });

  beforeAll(async () => {
    process.env.AUTH_THROTTLE_LIMIT = String(IP_LIMIT);
    process.env.AUTH_ACCOUNT_THROTTLE_LIMIT = String(ACCOUNT_LIMIT);
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  it('limits login by account, whatever the case of the e-mail, then by address', async () => {
    const target = email();
    for (let attempt = 0; attempt < ACCOUNT_LIMIT; attempt += 1) {
      await login(target).expect(401);
    }
    const blocked = await login(target.toUpperCase()).expect(429);
    expect(blocked.body).toMatchObject({ message: TOO_MANY_ATTEMPTS });

    for (let attempt = ACCOUNT_LIMIT + 1; attempt < IP_LIMIT; attempt += 1) {
      await login(email()).expect(401);
    }
    const byAddress = await login(email()).expect(429);
    expect(byAddress.body).toMatchObject({ message: TOO_MANY_ATTEMPTS });
  });

  it('limits register by address', async () => {
    const register = () =>
      request(server())
        .post('/auth/register')
        .send({ name: 'Paul', email: email(), password: PASSWORD });
    for (let attempt = 0; attempt < IP_LIMIT; attempt += 1) {
      await register().expect(201);
    }
    const blocked = await register().expect(429);
    expect(blocked.body).toMatchObject({ message: TOO_MANY_ATTEMPTS });
  });
});

describe('account e-mail rate limit', () => {
  let context: TestContext;
  const post = (path: string, body: object) =>
    request(context.app.getHttpServer()).post(path).send(body);

  beforeAll(async () => {
    process.env.AUTH_THROTTLE_LIMIT = String(IP_LIMIT);
    process.env.AUTH_ACCOUNT_THROTTLE_LIMIT = String(ACCOUNT_LIMIT);
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  it.each(['/auth/password/forgot', '/auth/email/resend'])(
    'limits %s by account, whatever the case of the e-mail, then by address',
    async (path) => {
      const target = `${randomUUID()}@dunari.test`;
      for (let attempt = 0; attempt < ACCOUNT_LIMIT; attempt += 1) {
        await post(path, { email: target }).expect(202);
      }
      const blocked = await post(path, { email: target.toUpperCase() }).expect(
        429,
      );
      expect(blocked.body).toMatchObject({ message: TOO_MANY_ATTEMPTS });

      for (let attempt = ACCOUNT_LIMIT + 1; attempt < IP_LIMIT; attempt += 1) {
        await post(path, { email: `${randomUUID()}@dunari.test` }).expect(202);
      }
      const byAddress = await post(path, {
        email: `${randomUUID()}@dunari.test`,
      }).expect(429);
      expect(byAddress.body).toMatchObject({ message: TOO_MANY_ATTEMPTS });
    },
  );

  it.each([
    ['/auth/email/confirm', { token: 'forjado' }],
    ['/auth/password/reset', { token: 'forjado', password: PASSWORD }],
  ])('limits %s by address', async (path, body) => {
    for (let attempt = 0; attempt < IP_LIMIT; attempt += 1) {
      await post(path, body).expect(400);
    }
    const blocked = await post(path, body).expect(429);
    expect(blocked.body).toMatchObject({ message: TOO_MANY_ATTEMPTS });
  });
});

describe('invite redeem rate limit', () => {
  let context: TestContext;

  beforeAll(async () => {
    process.env.AUTH_THROTTLE_LIMIT = String(IP_LIMIT);
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  it('limits redeeming an invite by address', async () => {
    const user = await registerUser(context.app);
    for (let attempt = 0; attempt < IP_LIMIT; attempt += 1) {
      await redeemInvite(context.app, user, '22222222').expect(404);
    }
    const blocked = await redeemInvite(context.app, user, '22222222').expect(
      429,
    );
    expect(blocked.body).toMatchObject({ message: TOO_MANY_ATTEMPTS });
  });
});

describe('password confirmation rate limit', () => {
  let context: TestContext;

  beforeAll(async () => {
    process.env.AUTH_ACCOUNT_THROTTLE_LIMIT = String(ACCOUNT_LIMIT);
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  it('stops guessing the password of an open session', async () => {
    const user = await registerUser(context.app);
    const attempt = (password: string) =>
      request(context.app.getHttpServer())
        .delete('/auth/me')
        .set('Authorization', bearer(user))
        .send({ password });
    for (let count = 0; count < ACCOUNT_LIMIT; count += 1) {
      await attempt('arrakis2027').expect(403);
    }
    const blocked = await attempt(PASSWORD).expect(429);
    expect(blocked.body).toMatchObject({ message: TOO_MANY_ATTEMPTS });
  });
});

describe('checkout rate limit', () => {
  let context: TestContext;

  beforeAll(async () => {
    process.env.AUTH_THROTTLE_LIMIT = String(IP_LIMIT);
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  it('limits how many checkouts an address opens', async () => {
    const user = await registerUser(context.app);
    const open = () =>
      request(context.app.getHttpServer())
        .post('/subscription/checkout')
        .set('Authorization', bearer(user))
        .send({ plan: 'FREE' });
    for (let attempt = 0; attempt < IP_LIMIT; attempt += 1) {
      await open().expect(400);
    }
    const blocked = await open().expect(429);
    expect(blocked.body).toMatchObject({ message: TOO_MANY_ATTEMPTS });
  });
});
