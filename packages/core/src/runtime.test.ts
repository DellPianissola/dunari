import {
  configureCore,
  type CoreConfig,
  coreConfig,
  createMemoryTokenStorage,
} from './runtime';

describe('coreConfig', () => {
  it('returns what the app configured at boot', () => {
    const config: CoreConfig = {
      apiUrl: '/api',
      notify: jest.fn(),
      session: 'cookie',
      tokenStorage: createMemoryTokenStorage(),
      randomUuid: () => 'id',
    };
    configureCore(config);

    expect(coreConfig()).toBe(config);
  });

  it('throws when the app never configured the core', async () => {
    await jest.isolateModulesAsync(async () => {
      const fresh = await import('./runtime');

      expect(() => fresh.coreConfig()).toThrow(/configureCore\(\)/);
    });
  });

  it('keeps the refresh token only in memory', async () => {
    const storage = createMemoryTokenStorage();
    expect(await storage.get()).toBeNull();
    await storage.set('token');
    expect(await storage.get()).toBe('token');
    await storage.clear();
    expect(await storage.get()).toBeNull();
  });
});
