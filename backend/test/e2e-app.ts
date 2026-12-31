import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { App } from 'supertest/types';
import { limitJsonBody } from '../src/common/body-limit';
import { PrismaService } from '../src/prisma/prisma.service';

export type TestApp = INestApplication<App> &
  Pick<NestExpressApplication, 'useBodyParser'>;

export interface TestContext {
  app: TestApp;
  prisma: PrismaService;
}

export async function createTestApp(
  configure: (builder: TestingModuleBuilder) => TestingModuleBuilder = (
    builder,
  ) => builder,
): Promise<TestContext> {
  // Dynamic so a spec sets env first; nodenext wants the '.js'.
  const { AppModule } = await import('../src/app.module.js');

  const moduleRef = await configure(
    Test.createTestingModule({ imports: [AppModule] }),
  ).compile();
  const app = moduleRef.createNestApplication<TestApp>();
  limitJsonBody(app);
  await app.init();

  return { app, prisma: app.get(PrismaService) };
}
