import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TOO_MANY_ATTEMPTS } from '../src/auth/messages';
import { PASSWORD } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';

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
