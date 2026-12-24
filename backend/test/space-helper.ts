import request from 'supertest';
import type { SpaceView } from '../src/spaces/spaces.service';
import { bearer, type TestUser } from './auth-helper';
import type { TestApp } from './e2e-app';

export interface CreatedInviteBody {
  id: string;
  code: string;
  expiresAt: string;
}

export async function createInvite(
  app: TestApp,
  owner: TestUser,
  spaceId = owner.spaceId,
): Promise<CreatedInviteBody> {
  const response = await request(app.getHttpServer())
    .post(`/spaces/${spaceId}/invites`)
    .set('Authorization', bearer(owner))
    .expect(201);
  return response.body as CreatedInviteBody;
}

export function redeemInvite(app: TestApp, user: TestUser, code: unknown) {
  return request(app.getHttpServer())
    .post('/invites/redeem')
    .set('Authorization', bearer(user))
    .send({ code });
}

export async function joinSpace(
  app: TestApp,
  owner: TestUser,
  user: TestUser,
): Promise<void> {
  const { code } = await createInvite(app, owner);
  await redeemInvite(app, user, code).expect(200);
}

export function endMembership(
  app: TestApp,
  actor: TestUser,
  spaceId: string,
  userId: string,
) {
  return request(app.getHttpServer())
    .delete(`/spaces/${spaceId}/members/${userId}`)
    .set('Authorization', bearer(actor));
}

export function transferOwnership(
  app: TestApp,
  actor: TestUser,
  spaceId: string,
  userId: unknown,
) {
  return request(app.getHttpServer())
    .put(`/spaces/${spaceId}/owner`)
    .set('Authorization', bearer(actor))
    .send({ userId });
}

export async function spacesOf(
  app: TestApp,
  user: TestUser,
): Promise<SpaceView[]> {
  const response = await request(app.getHttpServer())
    .get('/spaces')
    .set('Authorization', bearer(user))
    .expect(200);
  return response.body as SpaceView[];
}
