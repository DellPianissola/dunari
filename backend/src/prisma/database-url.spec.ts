import { resolveDatabaseUrl } from './database-url';

const PARTS = {
  POSTGRES_USER: 'dono',
  POSTGRES_PASSWORD: 'senha',
  POSTGRES_PORT: '5532',
  POSTGRES_DB: 'dunari',
};

describe('resolveDatabaseUrl', () => {
  it('prefers DATABASE_URL', () => {
    expect(
      resolveDatabaseUrl({ ...PARTS, DATABASE_URL: 'postgresql://x/y' }),
    ).toBe('postgresql://x/y');
  });

  it('builds the host URL from the Postgres variables', () => {
    expect(resolveDatabaseUrl(PARTS)).toBe(
      'postgresql://dono:senha@localhost:5532/dunari',
    );
  });

  it('names the variables it cannot do without', () => {
    expect(() => resolveDatabaseUrl({ POSTGRES_USER: 'dono' })).toThrow(
      /POSTGRES_PASSWORD, POSTGRES_PORT, POSTGRES_DB/,
    );
  });
});
