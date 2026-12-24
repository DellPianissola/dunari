import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { TestApp } from './e2e-app';

export const PASSWORD = 'dunas2026';

export interface TestUser {
  id: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  spaceId: string;
}

export const bearer = (user: Pick<TestUser, 'accessToken'>) =>
  `Bearer ${user.accessToken}`;

export async function registerUser(
  app: TestApp,
  name = 'Paul',
): Promise<TestUser> {
  const email = `${randomUUID()}@dunari.test`;
  const server = app.getHttpServer();
  await request(server)
    .post('/auth/register')
    .send({ name, email, password: PASSWORD })
    .expect(201);
  return signIn(app, email);
}

export async function signIn(
  app: TestApp,
  email: string,
  password = PASSWORD,
): Promise<TestUser> {
  const server = app.getHttpServer();
  const login = await request(server)
    .post('/auth/login')
    .send({ email, password })
    .expect(200);
  const { accessToken, refreshToken, user } = login.body as {
    accessToken: string;
    refreshToken: string;
    user: { id: string };
  };
  const spaces = await request(server)
    .get('/spaces')
    .set('Authorization', `Bearer ${accessToken}`)
    .expect(200);
  const [space] = spaces.body as { id: string }[];
  return { id: user.id, email, accessToken, refreshToken, spaceId: space.id };
}
