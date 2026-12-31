import { createPreferences } from './preferences';

const mockVault = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (name: string) => mockVault.get(name) ?? null),
  setItemAsync: jest.fn(async (name: string, value: string) => {
    mockVault.set(name, value);
  }),
  deleteItemAsync: jest.fn(async (name: string) => {
    mockVault.delete(name);
  }),
}));

describe('preferences', () => {
  beforeEach(() => mockVault.clear());

  it('keeps what was written for the next time the app opens', async () => {
    await createPreferences().write('tour:1', '1');

    expect(await createPreferences().read('tour:1')).toBe('1');
    expect(await createPreferences().read('other')).toBeNull();
  });

  it('keeps every value when two are written at once', async () => {
    const preferences = createPreferences();

    await Promise.all([
      preferences.write('a', '1'),
      preferences.write('b', '2'),
      preferences.remove('a'),
    ]);

    expect(await preferences.read('a')).toBeNull();
    expect(await preferences.read('b')).toBe('2');
  });

  it('starts over from what cannot be read', async () => {
    mockVault.set('dunari.preferences', 'not json');
    const preferences = createPreferences();

    expect(await preferences.read('a')).toBeNull();
    await preferences.write('a', '1');
    expect(await preferences.read('a')).toBe('1');
  });

  it('forgets everything on clear', async () => {
    const preferences = createPreferences();
    await preferences.write('a', '1');

    await preferences.clear();

    expect(await preferences.read('a')).toBeNull();
  });
});
