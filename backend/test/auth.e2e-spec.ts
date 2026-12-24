import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { sessionLifetime } from '../src/auth/session-cookie';
import { UNKNOWN_FIELD } from '../src/common/validation';
import { bearer, PASSWORD, registerUser, type TestUser } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';

const sessionIdOf = (user: TestUser) => user.refreshToken.split('.')[0];

describe('auth', () => {
  let context: TestContext;
  const server = () => context.app.getHttpServer();

  beforeAll(async () => {
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  it('registers, logs in and answers who is signed in', async () => {
    const user = await registerUser(context.app, 'Chani');
    const me = await request(server())
      .get('/auth/me')
      .set('Authorization', bearer(user))
      .expect(200);
    expect(me.body).toEqual({
      id: user.id,
      name: 'Chani',
      email: user.email,
      emailVerified: false,
      canImportSheets: false,
    });
  });

  it('never stores or returns the password', async () => {
    const user = await registerUser(context.app);
    const row = await context.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(row.passwordHash).toMatch(/^\$argon2id\$/);
    expect(JSON.stringify(row)).not.toContain(PASSWORD);
  });

  it('refuses a weak password, a repeated e-mail and an unknown field', async () => {
    const user = await registerUser(context.app);
    const base = { name: 'Paul', email: user.email, password: PASSWORD };
    await request(server()).post('/auth/register').send(base).expect(409);
    await request(server())
      .post('/auth/register')
      .send({ ...base, email: 'novo@dunari.test', password: 'curta1' })
      .expect(400);
    const unknown = await request(server())
      .post('/auth/register')
      .send({ ...base, email: 'outro@dunari.test', role: 'admin' })
      .expect(400);
    expect((unknown.body as { message: string[] }).message).toEqual([
      UNKNOWN_FIELD,
    ]);
    const empty = await request(server())
      .post('/auth/register')
      .send({})
      .expect(400);
    expect((empty.body as { message: string[] }).message).toEqual([
      'O nome aceita no máximo 80 caracteres.',
      'Informe o nome.',
      'Informe um e-mail válido.',
      'Informe a senha.',
    ]);
  });

  it('answers 409, never 500, when the same e-mail registers twice at once', async () => {
    const body = {
      name: 'Paul',
      email: `${randomUUID()}@dunari.test`,
      password: PASSWORD,
    };
    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        request(server()).post('/auth/register').send(body),
      ),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409, 409, 409,
    ]);
    expect(
      await context.prisma.user.count({ where: { email: body.email } }),
    ).toBe(1);
  });

  it('refuses a name with a control character', async () => {
    await request(server())
      .post('/auth/register')
      .send({
        name: 'Pa\u0000ul',
        email: `${randomUUID()}@dunari.test`,
        password: PASSWORD,
      })
      .expect(400);
  });

  it('treats the e-mail as case-insensitive', async () => {
    const user = await registerUser(context.app);
    await request(server())
      .post('/auth/login')
      .send({ email: user.email.toUpperCase(), password: PASSWORD })
      .expect(200);
  });

  it('answers the same 401 for a wrong password and an unknown e-mail', async () => {
    const user = await registerUser(context.app);
    const wrong = await request(server())
      .post('/auth/login')
      .send({ email: user.email, password: 'errada123' })
      .expect(401);
    const unknown = await request(server())
      .post('/auth/login')
      .send({ email: 'ninguem@dunari.test', password: PASSWORD })
      .expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('rotates the refresh token and ends the session when an old one returns', async () => {
    const user = await registerUser(context.app);
    const first = await request(server())
      .post('/auth/refresh')
      .send({ refreshToken: user.refreshToken })
      .expect(200);
    const rotated = first.body as { accessToken: string; refreshToken: string };
    expect(rotated.refreshToken).not.toBe(user.refreshToken);

    await request(server())
      .post('/auth/refresh')
      .send({ refreshToken: user.refreshToken })
      .expect(401);
    await request(server())
      .post('/auth/refresh')
      .send({ refreshToken: rotated.refreshToken })
      .expect(401);
    await request(server())
      .get('/auth/me')
      .set('Authorization', bearer(rotated))
      .expect(401);
  });

  it('ends the session when two refreshes race with the same token', async () => {
    const user = await registerUser(context.app);
    const responses = await Promise.all(
      [1, 2].map(() =>
        request(server())
          .post('/auth/refresh')
          .send({ refreshToken: user.refreshToken }),
      ),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 401,
    ]);
    const winner = responses.find((response) => response.status === 200);
    await request(server())
      .get('/auth/me')
      .set('Authorization', bearer(winner?.body as { accessToken: string }))
      .expect(401);
  });

  it('ends a session whose expiry has passed', async () => {
    const user = await registerUser(context.app);
    await context.prisma.session.update({
      where: { id: sessionIdOf(user) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await request(server())
      .get('/auth/me')
      .set('Authorization', bearer(user))
      .expect(401);
    await request(server())
      .post('/auth/refresh')
      .send({ refreshToken: user.refreshToken })
      .expect(401);
  });

  it('stops extending a session at its absolute lifetime', async () => {
    const { maxMs } = sessionLifetime();
    const nearTheEnd = await registerUser(context.app);
    const createdAt = new Date(Date.now() - maxMs + 60_000);
    await context.prisma.session.update({
      where: { id: sessionIdOf(nearTheEnd) },
      data: { createdAt },
    });
    await request(server())
      .post('/auth/refresh')
      .send({ refreshToken: nearTheEnd.refreshToken })
      .expect(200);
    const capped = await context.prisma.session.findUniqueOrThrow({
      where: { id: sessionIdOf(nearTheEnd) },
    });
    expect(capped.expiresAt.getTime()).toBe(createdAt.getTime() + maxMs);

    const pastTheEnd = await registerUser(context.app);
    await context.prisma.session.update({
      where: { id: sessionIdOf(pastTheEnd) },
      data: { createdAt: new Date(Date.now() - maxMs - 1000) },
    });
    await request(server())
      .post('/auth/refresh')
      .send({ refreshToken: pastTheEnd.refreshToken })
      .expect(401);
    await request(server())
      .get('/auth/me')
      .set('Authorization', bearer(pastTheEnd))
      .expect(401);
  });

  it('clears the dead sessions of the user at the next login', async () => {
    const user = await registerUser(context.app);
    await request(server())
      .post('/auth/logout')
      .send({ refreshToken: user.refreshToken })
      .expect(204);
    await request(server())
      .post('/auth/login')
      .send({ email: user.email, password: PASSWORD })
      .expect(200);
    const sessions = await context.prisma.session.findMany({
      where: { userId: user.id },
    });
    expect(sessions.map((session) => session.revokedAt)).toEqual([null]);
  });

  it('ends the access token at logout', async () => {
    const user = await registerUser(context.app);
    await request(server())
      .post('/auth/logout')
      .send({ refreshToken: user.refreshToken })
      .expect(204);
    await request(server())
      .get('/auth/me')
      .set('Authorization', bearer(user))
      .expect(401);
  });

  it('keeps the refresh token in an httpOnly cookie when asked', async () => {
    const user = await registerUser(context.app);
    const agent = request.agent(server());
    const login = await agent
      .post('/auth/login')
      .send({ email: user.email, password: PASSWORD, session: 'cookie' })
      .expect(200);
    expect(login.body).not.toHaveProperty('refreshToken');
    const [cookie] = login.get('Set-Cookie') ?? [];
    expect(cookie).toMatch(/^dunari_refresh=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);

    const refreshed = await agent.post('/auth/refresh').send({}).expect(200);
    expect(refreshed.body).not.toHaveProperty('refreshToken');
    expect(refreshed.get('Set-Cookie')?.[0]).toMatch(/^dunari_refresh=/);

    const emptyToken = await agent
      .post('/auth/refresh')
      .send({ refreshToken: '' })
      .expect(200);
    expect(emptyToken.body).not.toHaveProperty('refreshToken');

    await agent.post('/auth/logout').send({ refreshToken: '' }).expect(204);
    await agent.post('/auth/refresh').send({}).expect(401);
  });

  it('scopes the cookie to the auth path and marks it Secure in production', async () => {
    const user = await registerUser(context.app);
    const login = () =>
      request(server())
        .post('/auth/login')
        .send({ email: user.email, password: PASSWORD, session: 'cookie' })
        .expect(200);
    const [plain] = (await login()).get('Set-Cookie') ?? [];
    expect(plain).toMatch(/; Path=\/auth(;|$)/);
    expect(plain).not.toMatch(/Secure/);

    const before = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const [secure] = (await login()).get('Set-Cookie') ?? [];
      expect(secure).toMatch(/; Secure(;|$)/);
      expect(secure).toMatch(/; Path=\/auth(;|$)/);
    } finally {
      process.env.NODE_ENV = before;
    }
  });

  it('answers 401 without a token and with a forged one', async () => {
    await request(server()).get('/auth/me').expect(401);
    await request(server())
      .get('/auth/me')
      .set('Authorization', 'Bearer forged.token.here')
      .expect(401);
    await request(server()).post('/auth/refresh').send({}).expect(401);
  });
});
