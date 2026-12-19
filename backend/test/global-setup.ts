import { execSync } from 'node:child_process';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { appRoleFromEnv, provisionAppRole } from '../src/prisma/app-role';
import { withOwner } from './owner-db';
import { rememberContainer } from './pg-container';

const APP_ROLE = { APP_DB_USER: 'dunari_app', APP_DB_PASSWORD: 'e2eapp' };

export default async function globalSetup(): Promise<void> {
  const container = await new PostgreSqlContainer('postgres:17-alpine').start();
  rememberContainer(container);
  Object.assign(process.env, APP_ROLE);

  const ownerUrl = container.getConnectionUri();
  process.env.MIGRATION_DATABASE_URL = ownerUrl;
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: ownerUrl },
    stdio: 'pipe',
  });

  const role = appRoleFromEnv();
  await withOwner((owner) => provisionAppRole(owner, role));

  const app = new URL(ownerUrl);
  app.username = role.name;
  app.password = role.password;
  process.env.DATABASE_URL = app.toString();
}
