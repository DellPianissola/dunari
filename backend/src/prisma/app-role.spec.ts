import { createHash, createHmac, pbkdf2Sync } from 'node:crypto';
import {
  appRoleFromEnv,
  provisionAppRole,
  scramVerifier,
  type SqlRunner,
} from './app-role';

function fakeDb({ owner = 'dunari', exists = false } = {}) {
  const executed: string[] = [];
  const formatted: { sql: string; values: unknown[] }[] = [];
  const db: SqlRunner = {
    $queryRawUnsafe: jest.fn((sql: string, ...values: unknown[]) => {
      if (sql.includes('current_user')) return Promise.resolve([{ owner }]);
      if (sql.includes('pg_roles')) {
        return Promise.resolve(exists ? [{ found: 1 }] : []);
      }
      formatted.push({ sql, values });
      return Promise.resolve([{ statement: 'GRANT …' }]);
    }) as SqlRunner['$queryRawUnsafe'],
    $executeRawUnsafe: jest.fn((sql: string) => {
      executed.push(sql);
      return Promise.resolve(0);
    }),
  };
  return { db, executed, formatted };
}

const ROLE = { name: 'dunari_app', password: 'secret' };

describe('provisionAppRole', () => {
  it('creates the role when it does not exist yet', async () => {
    const { db, formatted, executed } = fakeDb();

    await provisionAppRole(db, ROLE);

    expect(formatted[0].sql).toContain("'CREATE ROLE %I WITH LOGIN");
    expect(formatted[0].values[0]).toBe('dunari_app');
    expect(executed).toHaveLength(1);
  });

  it('updates a role that exists, so rotating the password is changing .env', async () => {
    const { db, formatted } = fakeDb({ exists: true });

    await provisionAppRole(db, ROLE);

    expect(formatted[0].sql).toContain("'ALTER ROLE %I WITH LOGIN");
  });

  it('never sends the password itself, only its SCRAM verifier', async () => {
    const { db, formatted } = fakeDb();

    await provisionAppRole(db, ROLE);

    const [, sent] = formatted[0].values as [string, string];
    expect(sent).toMatch(/^SCRAM-SHA-256\$4096:/);
    expect(sent).not.toContain('secret');
  });

  it('grants the tables future migrations create', async () => {
    const { db, formatted } = fakeDb();

    await provisionAppRole(db, ROLE);

    expect(formatted[0].sql).toContain('ALTER DEFAULT PRIVILEGES');
  });

  it('refuses to turn the owner into the restricted role', async () => {
    const { db, executed } = fakeDb({ owner: 'dunari' });

    await expect(
      provisionAppRole(db, { name: 'dunari', password: 'secret' }),
    ).rejects.toThrow('APP_DB_USER');
    expect(executed).toEqual([]);
  });
});

describe('scramVerifier', () => {
  it('follows RFC 5802 with the salt it is given', () => {
    const salt = Buffer.from('0123456789abcdef');
    const salted = pbkdf2Sync('secret', salt, 4096, 32, 'sha256');
    const storedKey = createHash('sha256')
      .update(createHmac('sha256', salted).update('Client Key').digest())
      .digest('base64');
    const serverKey = createHmac('sha256', salted)
      .update('Server Key')
      .digest('base64');

    expect(scramVerifier('secret', salt)).toBe(
      `SCRAM-SHA-256$4096:${salt.toString('base64')}$${storedKey}:${serverKey}`,
    );
  });
});

describe('appRoleFromEnv', () => {
  it('reads the name and the password', () => {
    expect(
      appRoleFromEnv({ APP_DB_USER: 'dunari_app', APP_DB_PASSWORD: 'secret' }),
    ).toEqual({ name: 'dunari_app', password: 'secret' });
  });

  it('requires both', () => {
    expect(() => appRoleFromEnv({ APP_DB_PASSWORD: 'secret' })).toThrow(
      'APP_DB_USER',
    );
    expect(() => appRoleFromEnv({ APP_DB_USER: 'dunari_app' })).toThrow(
      'APP_DB_PASSWORD',
    );
  });

  it('refuses a password that would break the connection URL', () => {
    expect(() =>
      appRoleFromEnv({ APP_DB_USER: 'dunari_app', APP_DB_PASSWORD: 'a@b/c' }),
    ).toThrow('letras e números');
  });
});
