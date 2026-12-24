import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import type { INestApplicationContext } from '@nestjs/common';
import request from 'supertest';
import type { ReviewAccountService } from '../src/sample-data/review-account.service';
import { bearer, PASSWORD, registerUser, signIn } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';
import { pullChanges } from './ledger-helper';
import { linksTo, RESET_PATH } from './mail-helper';

const NOW = new Date('2026-12-24T12:00:00.000Z');
const NEW_PASSWORD = 'arrakis2027';

describe('review account', () => {
  let context: TestContext;
  let seeder: INestApplicationContext;
  let review: ReviewAccountService;
  let email: string;

  const server = () => context.app.getHttpServer();
  const login = (password = PASSWORD) =>
    request(server()).post('/auth/login').send({ email, password });
  const sync = (password = PASSWORD) => review.sync({ email, password }, NOW);
  beforeAll(async () => {
    context = await createTestApp();
    const { SampleDataModule } =
      await import('../src/sample-data/sample-data.module.js');
    const { ReviewAccountService: Service } =
      await import('../src/sample-data/review-account.service.js');
    seeder = await NestFactory.createApplicationContext(SampleDataModule, {
      logger: ['error'],
    });
    review = seeder.get(Service);
  });
  beforeEach(() => {
    email = `${randomUUID()}@dunari.test`;
  });
  afterEach(() => review.sync(null));
  afterAll(async () => {
    await seeder.close();
    await context.app.close();
  });

  it('signs in confirmed, with a filled space', async () => {
    expect(await sync()).toBe('created');

    const response = await login().expect(200);
    expect(response.body).toMatchObject({ user: { emailVerified: true } });
    const feed = await pullChanges(
      context.app,
      await signIn(context.app, email),
    );
    const incomeMonths = new Set(feed.incomes.map(({ month }) => month));
    expect(incomeMonths).toContain('2026-12');
    expect(incomeMonths).toContain('2027-01');
    expect(feed.expenses.length).toBeGreaterThan(0);
    expect(feed.goals).toHaveLength(1);
    expect(feed.contributions).toHaveLength(12);
    expect(feed.objectives).toHaveLength(1);
    expect(feed.deposits).toHaveLength(12);
  });

  it('keeps what the reviewer changed on the next deploy', async () => {
    await sync();
    const user = await signIn(context.app, email);
    const [expense] = (await pullChanges(context.app, user)).expenses;
    await request(server())
      .post(`/spaces/${user.spaceId}/changes`)
      .set('Authorization', bearer(user))
      .send({
        operations: [
          { opId: randomUUID(), type: 'expense.delete', id: expense.id },
        ],
      })
      .expect(200);

    expect(await sync()).toBe('unchanged');

    const { expenses } = await pullChanges(context.app, user);
    expect(expenses.find(({ id }) => id === expense.id)?.deleted).toBe(true);
  });

  it('follows the password in the environment and ends the sessions', async () => {
    await sync();
    const user = await signIn(context.app, email);

    expect(await sync(NEW_PASSWORD)).toBe('password-changed');

    await login(PASSWORD).expect(401);
    await login(NEW_PASSWORD).expect(200);
    await request(server())
      .get('/auth/me')
      .set('Authorization', bearer(user))
      .expect(401);
  });

  it('never takes over the account of a person', async () => {
    await sync();
    const reviewEmail = email;
    const person = await registerUser(context.app);
    email = person.email;

    expect(await sync(NEW_PASSWORD)).toBe('email-taken');

    await login(PASSWORD).expect(200);
    email = reviewEmail;
    await login(PASSWORD).expect(200);
  });

  it('closes the account when the e-mail changes or goes away', async () => {
    await sync();
    const { spaceId } = await signIn(context.app, email);
    const first = email;
    email = `${randomUUID()}@dunari.test`;

    expect(await sync()).toBe('created');
    expect(await context.prisma.user.count({ where: { email: first } })).toBe(
      0,
    );
    expect(await context.prisma.space.count({ where: { id: spaceId } })).toBe(
      0,
    );

    expect(await review.sync(null)).toBe('closed');
    await login().expect(401);
  });

  it('is never sent an e-mail', async () => {
    await sync();

    await request(server())
      .post('/auth/password/forgot')
      .send({ email })
      .expect(202);

    expect(linksTo(context.app, email, RESET_PATH)).toEqual([]);
  });
});
