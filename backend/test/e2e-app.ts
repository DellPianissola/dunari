import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';

export type TestApp = INestApplication<App>;

export interface TestContext {
  app: TestApp;
  prisma: PrismaService;
}

export async function createTestApp(): Promise<TestContext> {
  // Dynamic, so a spec can set env before the module loads. The '.js' is what nodenext asks for.
  const { AppModule } = await import('../src/app.module.js');

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<TestApp>();
  await app.init();

  return { app, prisma: app.get(PrismaService) };
}
