import request from 'supertest';
import { createTestApp, type TestApp } from './e2e-app';

describe('GET /health (e2e)', () => {
  let app: TestApp;

  beforeAll(async () => {
    ({ app } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers ok with the database up', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.body).toEqual({ status: 'ok' });
  });
});
