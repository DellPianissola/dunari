import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..');
const COMPOSE = join(__dirname, '../../../compose.yaml');

const BUILT_BY_COMPOSE = new Set(['DATABASE_URL', 'NODE_ENV']);
const HOST_ONLY_FALLBACK = new Set([
  'POSTGRES_USER',
  'POSTGRES_PASSWORD',
  'POSTGRES_PORT',
  'POSTGRES_DB',
]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory())
      return entry.name === 'generated' ? [] : sourceFiles(path);
    return entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')
      ? [path]
      : [];
  });
}

function namesReadByTheApi(): Set<string> {
  const pattern =
    /env\.([A-Z][A-Z0-9_]+)|(?:intEnv|requireEnv)\(\s*'([A-Z0-9_]+)'/g;
  const names = new Set<string>();
  for (const file of sourceFiles(SRC)) {
    for (const match of readFileSync(file, 'utf-8').matchAll(pattern)) {
      names.add(match[1] ?? match[2]);
    }
  }
  return names;
}

function namesGivenToTheApi(): Set<string> {
  const compose = readFileSync(COMPOSE, 'utf-8').replace(/\r\n/g, '\n');
  const service = /^ {2}api:\n([\s\S]*?)(?=^ {2}\S)/m.exec(compose)?.[1] ?? '';
  const environment =
    /^ {4}environment:\n((?: {6}.*\n)+)/m.exec(service)?.[1] ?? '';
  return new Set(
    [...environment.matchAll(/^ {6}- ([A-Z0-9_]+)/gm)].map((match) => match[1]),
  );
}

describe('the api service environment in compose.yaml', () => {
  const read = namesReadByTheApi();
  const given = namesGivenToTheApi();

  it('finds the variables on both sides', () => {
    expect(read).toContain('API_PORT');
    expect(given).toContain('API_PORT');
  });

  it('passes every variable the API reads', () => {
    const missing = [...read].filter(
      (name) =>
        !given.has(name) &&
        !BUILT_BY_COMPOSE.has(name) &&
        !HOST_ONLY_FALLBACK.has(name),
    );
    expect(missing).toEqual([]);
  });

  it('passes nothing the API does not read', () => {
    const extra = [...given].filter(
      (name) => !read.has(name) && name !== 'MIGRATION_DATABASE_URL',
    );
    expect(extra).toEqual([]);
  });
});
