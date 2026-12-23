import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { hashSecret } from '../src/common/secret';
import { LINK_INVALID } from '../src/auth/messages';
import { UNKNOWN_FIELD } from '../src/common/validation';
import { bearer, PASSWORD, registerUser } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';
import { CONFIRM_PATH, lastTokenTo, linksTo, RESET_PATH } from './mail-helper';
import { withOwner } from './owner-db';

const NEW_PASSWORD = 'arrakis2027';

describe('account e-mail', () => {
  let context: TestContext;
  const server = () => context.app.getHttpServer();
  const post = (path: string, body: object) =>
    request(server()).post(path).send(body);
  const me = (accessToken: string) =>
    request(server())
      .get('/auth/me')
      .set('Authorization', bearer({ accessToken }));
  const login = (email: string, password: string) =>
    post('/auth/login', { email, password });
  const expire = (token: string) =>
    context.prisma.accountToken.update({
      where: { tokenHash: hashSecret(token) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

  beforeAll(async () => {
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  describe('confirmation', () => {
    it('sends the link at registration, to the web, with the token in the fragment', async () => {
      const user = await registerUser(context.app);
      const [link] = linksTo(context.app, user.email, CONFIRM_PATH);

      expect(link.origin).toBe(process.env.WEB_PUBLIC_URL);
      expect(link.search).toBe('');
      expect(link.hash).toMatch(/^#token=.+/);
    });

    it('lets an unconfirmed account use the app and confirms it once', async () => {
      const user = await registerUser(context.app);
      const token = lastTokenTo(context.app, user.email, CONFIRM_PATH);
      expect((await me(user.accessToken).expect(200)).body).toMatchObject({
        emailVerified: false,
      });

      await post('/auth/email/confirm', { token }).expect(204);
      expect((await me(user.accessToken).expect(200)).body).toMatchObject({
        emailVerified: true,
      });
      const signedIn = await login(user.email, PASSWORD).expect(200);
      expect(signedIn.body).toMatchObject({ user: { emailVerified: true } });

      const again = await post('/auth/email/confirm', { token }).expect(400);
      expect(again.body).toMatchObject({ message: LINK_INVALID });
    });

    it('stores the token only as a hash', async () => {
      const user = await registerUser(context.app);
      const token = lastTokenTo(context.app, user.email, CONFIRM_PATH);
      const rows = await context.prisma.accountToken.findMany({
        where: { userId: user.id },
      });

      expect(rows.map((row) => row.tokenHash)).toEqual([hashSecret(token)]);
      expect(JSON.stringify(rows)).not.toContain(token);
    });

    it('refuses an expired, a forged and a malformed token', async () => {
      const user = await registerUser(context.app);
      const token = lastTokenTo(context.app, user.email, CONFIRM_PATH);
      await expire(token);

      for (const candidate of [token, 'forjado']) {
        const refused = await post('/auth/email/confirm', {
          token: candidate,
        }).expect(400);
        expect(refused.body).toMatchObject({ message: LINK_INVALID });
      }
      for (const body of [{ token: 42 }, { token: '' }, {}]) {
        const refused = await post('/auth/email/confirm', body).expect(400);
        expect(refused.body).toMatchObject({ message: [LINK_INVALID] });
      }
      await post('/auth/email/confirm', { token, userId: user.id }).expect(400);
      expect((await me(user.accessToken)).body).toMatchObject({
        emailVerified: false,
      });
    });

    it('confirms once when the same link is used twice at the same time', async () => {
      const user = await registerUser(context.app);
      const token = lastTokenTo(context.app, user.email, CONFIRM_PATH);
      const responses = await Promise.all(
        Array.from({ length: 4 }, () => post('/auth/email/confirm', { token })),
      );
      expect(responses.map((response) => response.status).sort()).toEqual([
        204, 400, 400, 400,
      ]);
    });

    it('sends a new link that replaces the earlier one', async () => {
      const user = await registerUser(context.app);
      const first = lastTokenTo(context.app, user.email, CONFIRM_PATH);
      await post('/auth/email/resend', {
        email: user.email.toUpperCase(),
      }).expect(202);
      const second = lastTokenTo(context.app, user.email, CONFIRM_PATH);

      expect(second).not.toBe(first);
      await post('/auth/email/confirm', { token: first }).expect(400);
      await post('/auth/email/confirm', { token: second }).expect(204);
    });

    it('answers the same for an unconfirmed, a confirmed and an unknown address', async () => {
      const pending = await registerUser(context.app);
      const confirmed = await registerUser(context.app);
      await post('/auth/email/confirm', {
        token: lastTokenTo(context.app, confirmed.email, CONFIRM_PATH),
      }).expect(204);
      const unknown = `${randomUUID()}@dunari.test`;

      const answers = [];
      for (const email of [pending.email, confirmed.email, unknown]) {
        const response = await post('/auth/email/resend', { email }).expect(
          202,
        );
        answers.push(response.body as unknown);
      }
      expect(answers).toEqual([{}, {}, {}]);
      expect(linksTo(context.app, pending.email, CONFIRM_PATH)).toHaveLength(2);
      expect(linksTo(context.app, confirmed.email, CONFIRM_PATH)).toHaveLength(
        1,
      );
      expect(linksTo(context.app, unknown, CONFIRM_PATH)).toEqual([]);
    });
  });

  describe('password recovery', () => {
    it('answers the same for a known and an unknown address', async () => {
      const user = await registerUser(context.app);
      const unknown = `${randomUUID()}@dunari.test`;

      const known = await post('/auth/password/forgot', {
        email: user.email,
      }).expect(202);
      const missing = await post('/auth/password/forgot', {
        email: unknown,
      }).expect(202);

      expect(known.body).toEqual(missing.body);
      expect(linksTo(context.app, user.email, RESET_PATH)).toHaveLength(1);
      expect(linksTo(context.app, unknown, RESET_PATH)).toEqual([]);
      await post('/auth/password/forgot', { email: 'sem-arroba' }).expect(400);
    });

    it('changes the password once and ends every session of the user', async () => {
      const user = await registerUser(context.app);
      const other = await login(user.email, PASSWORD).expect(200);
      const { accessToken, refreshToken } = other.body as {
        accessToken: string;
        refreshToken: string;
      };
      await post('/auth/password/forgot', { email: user.email }).expect(202);
      const token = lastTokenTo(context.app, user.email, RESET_PATH);

      await post('/auth/password/reset', {
        token,
        password: NEW_PASSWORD,
      }).expect(204);

      await me(user.accessToken).expect(401);
      await me(accessToken).expect(401);
      await post('/auth/refresh', { refreshToken }).expect(401);
      await login(user.email, PASSWORD).expect(401);
      await login(user.email, NEW_PASSWORD).expect(200);

      const again = await post('/auth/password/reset', {
        token,
        password: PASSWORD,
      }).expect(400);
      expect(again.body).toMatchObject({ message: LINK_INVALID });
      await login(user.email, NEW_PASSWORD).expect(200);
    });

    it('keeps the token when the new password is refused by the policy', async () => {
      const user = await registerUser(context.app);
      await post('/auth/password/forgot', { email: user.email }).expect(202);
      const token = lastTokenTo(context.app, user.email, RESET_PATH);

      await post('/auth/password/reset', { token, password: 'curta1' }).expect(
        400,
      );
      await post('/auth/password/reset', { token }).expect(400);
      const unknown = await post('/auth/password/reset', {
        token,
        password: NEW_PASSWORD,
        email: user.email,
      }).expect(400);
      expect(unknown.body).toMatchObject({ message: [UNKNOWN_FIELD] });
      await me(user.accessToken).expect(200);

      await post('/auth/password/reset', {
        token,
        password: NEW_PASSWORD,
      }).expect(204);
    });

    it('refuses an expired token and one meant to confirm the e-mail', async () => {
      const user = await registerUser(context.app);
      const confirmation = lastTokenTo(context.app, user.email, CONFIRM_PATH);
      await post('/auth/password/forgot', { email: user.email }).expect(202);
      const token = lastTokenTo(context.app, user.email, RESET_PATH);
      await expire(token);

      for (const candidate of [token, confirmation]) {
        const refused = await post('/auth/password/reset', {
          token: candidate,
          password: NEW_PASSWORD,
        }).expect(400);
        expect(refused.body).toMatchObject({ message: LINK_INVALID });
      }
      await post('/auth/email/confirm', { token }).expect(400);
      await login(user.email, PASSWORD).expect(200);
    });

    it('keeps only the latest reset link alive', async () => {
      const user = await registerUser(context.app);
      await post('/auth/password/forgot', { email: user.email }).expect(202);
      const first = lastTokenTo(context.app, user.email, RESET_PATH);
      await post('/auth/password/forgot', { email: user.email }).expect(202);

      await post('/auth/password/reset', {
        token: first,
        password: NEW_PASSWORD,
      }).expect(400);
      await login(user.email, PASSWORD).expect(200);
    });

    it('removes the tokens with the account', async () => {
      const user = await registerUser(context.app);
      await post('/auth/password/forgot', { email: user.email }).expect(202);
      await withOwner((owner) => owner.user.delete({ where: { id: user.id } }));

      expect(
        await context.prisma.accountToken.count({ where: { userId: user.id } }),
      ).toBe(0);
    });
  });
});
