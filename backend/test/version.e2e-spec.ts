import { readFileSync } from 'node:fs';
import request from 'supertest';
import { createTestApp, type TestApp } from './e2e-app';

describe('GET /version (e2e)', () => {
  let app: TestApp;

  beforeAll(async () => {
    ({ app } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the version package.json declares, without a session', async () => {
    const { version } = JSON.parse(readFileSync('package.json', 'utf-8')) as {
      version: string;
    };
    const res = await request(app.getHttpServer()).get('/version').expect(200);

    expect(res.body).toEqual({ version });
  });
});
