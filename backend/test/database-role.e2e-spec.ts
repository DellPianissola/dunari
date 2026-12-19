import { appRoleFromEnv, provisionAppRole } from '../src/prisma/app-role';
import { createTestApp, type TestApp } from './e2e-app';
import { withOwner } from './owner-db';
import { PrismaService } from '../src/prisma/prisma.service';

describe('API database role (e2e)', () => {
  let app: TestApp;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('connects as the restricted role, not the owner', async () => {
    const [{ role, superuser, bypassesRls }] = await prisma.$queryRawUnsafe<
      { role: string; superuser: boolean; bypassesRls: boolean }[]
    >(
      `SELECT current_user AS role,
              current_setting('is_superuser') = 'on' AS superuser,
              (SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user) AS "bypassesRls"`,
    );

    expect(role).toBe(process.env.APP_DB_USER);
    expect(superuser).toBe(false);
    expect(bypassesRls).toBe(false);
  });

  it('runs queries but cannot change the schema', async () => {
    await expect(
      prisma.$queryRawUnsafe('SELECT app_user_id()'),
    ).resolves.toBeDefined();

    await expect(
      prisma.$executeRawUnsafe('CREATE TABLE intruder (id int)'),
    ).rejects.toThrow(/permission denied/);
    await expect(
      prisma.$executeRawUnsafe('DROP FUNCTION app_user_id()'),
    ).rejects.toThrow(/must be owner/);
  });

  it('cannot touch the migration history nor create roles', async () => {
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM "_prisma_migrations"'),
    ).rejects.toThrow(/permission denied/);
    await expect(
      prisma.$executeRawUnsafe("CREATE ROLE intruder LOGIN PASSWORD 'x'"),
    ).rejects.toThrow(/permission denied/);
  });

  it('reaches a table a later migration creates, before any reboot', async () => {
    await withOwner((owner) =>
      owner.$executeRawUnsafe('CREATE TABLE later_migration (id int)'),
    );
    try {
      await expect(
        prisma.$queryRawUnsafe('SELECT count(*) FROM later_migration'),
      ).resolves.toBeDefined();
    } finally {
      await withOwner((owner) =>
        owner.$executeRawUnsafe('DROP TABLE later_migration'),
      );
    }
  });

  it('provisions again on every boot without losing access', async () => {
    await withOwner((owner) => provisionAppRole(owner, appRoleFromEnv()));

    await expect(
      prisma.$queryRawUnsafe('SELECT app_user_id()'),
    ).resolves.toBeDefined();
  });
});
