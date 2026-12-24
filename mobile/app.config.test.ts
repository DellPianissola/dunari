const URLS = {
  EXPO_PUBLIC_API_URL: 'https://dunari.test/api',
  EXPO_PUBLIC_WEB_URL: 'https://dunari.test',
};
const before = { ...process.env };

function configFor(env: Record<string, string>): { icon?: string } {
  for (const name of Object.keys(URLS)) delete process.env[name];
  Object.assign(process.env, env);
  let config: { icon?: string } = {};
  jest.isolateModules(() => {
    config = (jest.requireActual('./app.config') as { default: object })
      .default;
  });
  return config;
}

afterEach(() => {
  process.env = { ...before };
});

describe('the addresses a store build carries', () => {
  it.each(['preview', 'production'])('are required by %s', (profile) => {
    const EAS_BUILD_PROFILE = profile;
    expect(configFor({ ...URLS, EAS_BUILD_PROFILE }).icon).toBeDefined();
    expect(() =>
      configFor({ ...URLS, EAS_BUILD_PROFILE, EXPO_PUBLIC_API_URL: '' }),
    ).toThrow('EXPO_PUBLIC_API_URL');
    expect(() =>
      configFor({
        ...URLS,
        EAS_BUILD_PROFILE,
        EXPO_PUBLIC_WEB_URL: 'http://192.168.0.10:5273',
      }),
    ).toThrow('EXPO_PUBLIC_WEB_URL');
  });

  it('are optional while developing', () => {
    expect(() => configFor({})).not.toThrow();
    expect(() => configFor({ EAS_BUILD_PROFILE: 'development' })).not.toThrow();
  });
});
