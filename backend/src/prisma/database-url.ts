const FALLBACK_PARTS = [
  'POSTGRES_USER',
  'POSTGRES_PASSWORD',
  'POSTGRES_PORT',
  'POSTGRES_DB',
] as const;

export function resolveDatabaseUrl(
  env: NodeJS.ProcessEnv = process.env,
): string {
  if (env.DATABASE_URL) {
    return env.DATABASE_URL;
  }

  const missing = FALLBACK_PARTS.filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Sem DATABASE_URL e sem ${missing.join(', ')}: não há como montar a URL do banco.`,
    );
  }

  const { POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_PORT, POSTGRES_DB } = env;
  return `postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:${POSTGRES_PORT}/${POSTGRES_DB}`;
}
