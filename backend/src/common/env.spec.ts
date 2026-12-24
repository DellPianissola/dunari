import { intEnv } from './env';

const NAME = 'INT_ENV_UNDER_TEST';

describe('intEnv', () => {
  afterEach(() => {
    delete process.env[NAME];
  });

  it('falls back when the variable is absent or empty', () => {
    expect(intEnv(NAME, 7)).toBe(7);
    process.env[NAME] = '';
    expect(intEnv(NAME, 7)).toBe(7);
    process.env[NAME] = '  ';
    expect(intEnv(NAME, 7)).toBe(7);
  });

  it('reads a positive integer', () => {
    process.env[NAME] = '42';
    expect(intEnv(NAME, 7)).toBe(42);
  });

  it.each(['0', '-1', '1.5', 'dez', '1e400'])('fails fast on %p', (raw) => {
    process.env[NAME] = raw;
    expect(() => intEnv(NAME, 7)).toThrow(NAME);
  });

  it('accepts zero only when the caller lowers the floor', () => {
    process.env[NAME] = '0';
    expect(intEnv(NAME, 7, 0)).toBe(0);
    process.env[NAME] = '-1';
    expect(() => intEnv(NAME, 7, 0)).toThrow(NAME);
  });
});
