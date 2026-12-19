import { configureCore, coreConfig } from './runtime';

describe('coreConfig', () => {
  it('returns what the app configured at boot', () => {
    const notify = jest.fn();
    configureCore({ apiUrl: '/api', notify });

    expect(coreConfig()).toEqual({ apiUrl: '/api', notify });
  });

  it('throws when the app never configured the core', async () => {
    await jest.isolateModulesAsync(async () => {
      const fresh = await import('./runtime');

      expect(() => fresh.coreConfig()).toThrow(/configureCore\(\)/);
    });
  });
});
