import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto';

export interface SqlRunner {
  $queryRawUnsafe<T = unknown>(sql: string, ...values: unknown[]): Promise<T>;
  $executeRawUnsafe(sql: string, ...values: unknown[]): Promise<number>;
}

export interface AppRole {
  name: string;
  password: string;
}

const URL_SAFE_PASSWORD = /^[A-Za-z0-9]+$/;
const SCRAM_ITERATIONS = 4096;

export function appRoleFromEnv(env: NodeJS.ProcessEnv = process.env): AppRole {
  const name = env.APP_DB_USER;
  const password = env.APP_DB_PASSWORD;
  if (!name) throw new Error('APP_DB_USER não definido no .env.');
  if (!password) throw new Error('APP_DB_PASSWORD não definido no .env.');
  if (!URL_SAFE_PASSWORD.test(password)) {
    throw new Error(
      'APP_DB_PASSWORD só aceita letras e números: ele entra na URL de conexão da API.',
    );
  }
  return { name, password };
}

// The format Postgres stores; sending it keeps the password itself out of any statement log.
export function scramVerifier(
  password: string,
  salt: Buffer = randomBytes(16),
): string {
  const salted = pbkdf2Sync(password, salt, SCRAM_ITERATIONS, 32, 'sha256');
  const hmac = (key: Buffer, text: string) =>
    createHmac('sha256', key).update(text).digest();
  const storedKey = createHash('sha256')
    .update(hmac(salted, 'Client Key'))
    .digest('base64');
  const serverKey = hmac(salted, 'Server Key').toString('base64');
  return `SCRAM-SHA-256$${SCRAM_ITERATIONS}:${salt.toString('base64')}$${storedKey}:${serverKey}`;
}

// The statements come back from format() so Postgres quotes the role and the verifier itself.
function statementsSql(verb: 'CREATE' | 'ALTER'): string {
  return `SELECT unnest(ARRAY[
    format('${verb} ROLE %I WITH LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS', $1::text, $2::text),
    format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), $1::text),
    format('GRANT USAGE ON SCHEMA public TO %I', $1::text),
    format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %I', $1::text),
    format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO %I', $1::text),
    format('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I', $1::text),
    format('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO %I', $1::text),
    format('REVOKE ALL ON TABLE _prisma_migrations FROM %I', $1::text)
  ]) AS statement`;
}

export async function provisionAppRole(
  db: SqlRunner,
  role: AppRole,
): Promise<void> {
  const [{ owner }] = await db.$queryRawUnsafe<{ owner: string }[]>(
    'SELECT current_user AS owner',
  );
  if (owner === role.name) {
    throw new Error(
      `APP_DB_USER (${role.name}) é o dono do banco; a API precisa de outro usuário.`,
    );
  }

  const existing = await db.$queryRawUnsafe<unknown[]>(
    'SELECT 1 AS found FROM pg_roles WHERE rolname = $1',
    role.name,
  );
  const statements = await db.$queryRawUnsafe<{ statement: string }[]>(
    statementsSql(existing.length > 0 ? 'ALTER' : 'CREATE'),
    role.name,
    scramVerifier(role.password),
  );
  for (const { statement } of statements) {
    await db.$executeRawUnsafe(statement);
  }
}
