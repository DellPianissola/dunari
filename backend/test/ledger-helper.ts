import request from 'supertest';
import type { ChangeFeed } from '../src/ledger/change-feed';
import type { OperationResult } from '../src/ledger/changes.service';
import { bearer, type TestUser } from './auth-helper';
import type { TestApp } from './e2e-app';

export async function pullChanges(
  app: TestApp,
  user: TestUser,
  since = 0,
  spaceId = user.spaceId,
): Promise<ChangeFeed> {
  const response = await request(app.getHttpServer())
    .get(`/spaces/${spaceId}/changes`)
    .query({ since })
    .set('Authorization', bearer(user))
    .expect(200);
  return response.body as ChangeFeed;
}

export async function pushChanges(
  app: TestApp,
  user: TestUser,
  operations: unknown[],
  spaceId = user.spaceId,
): Promise<OperationResult[]> {
  const response = await request(app.getHttpServer())
    .post(`/spaces/${spaceId}/changes`)
    .set('Authorization', bearer(user))
    .send({ operations })
    .expect(200);
  return (response.body as { results: OperationResult[] }).results;
}

export async function firstCategoryId(
  app: TestApp,
  user: TestUser,
): Promise<string> {
  return (await pullChanges(app, user)).categories[0].id;
}
