import {
  configureCore,
  type CoreConfig,
  coreConfig,
  createMemoryLocalStore,
  type LocalStore,
} from '../runtime';
import {
  accountStore,
  forgetUser,
  keepUser,
  restoreUser,
  wipeLocal,
} from './localAccount';

const PAUL = {
  id: 'paul',
  name: 'Paul',
  email: 'paul@dunari.test',
  emailVerified: true,
  canImportSheets: false,
};
const CHANI = {
  id: 'chani',
  name: 'Chani',
  email: 'chani@dunari.test',
  emailVerified: true,
  canImportSheets: false,
};

describe('the account kept on the device', () => {
  let base: CoreConfig;
  let localStore: LocalStore;

  beforeEach(async () => {
    base = coreConfig();
    localStore = createMemoryLocalStore();
    configureCore({ ...base, localStore });
    await forgetUser();
  });

  afterEach(() => configureCore(base));

  it('hands the device over only once somebody is kept', async () => {
    expect(accountStore()).toBeUndefined();

    await keepUser(PAUL);
    expect(accountStore()).toBe(localStore);
  });

  it('is read back until forgotten', async () => {
    expect(await restoreUser()).toBeNull();

    await keepUser(PAUL);
    expect(await restoreUser()).toEqual(PAUL);
    expect(accountStore()).toBe(localStore);

    await forgetUser();
    expect(await restoreUser()).toBeNull();
    expect(accountStore()).toBeUndefined();
  });

  it('keeps the data when the same account comes back', async () => {
    await keepUser(PAUL);
    await localStore.write('space.one', 'x');
    await forgetUser();
    await keepUser(PAUL);

    expect(await localStore.read('space.one')).toBe('x');
  });

  it('takes the device from whoever was there before', async () => {
    await keepUser(PAUL);
    await localStore.write('space.one', 'x');
    await keepUser(CHANI);

    expect(await localStore.read('space.one')).toBeNull();
    expect(await restoreUser()).toEqual(CHANI);
  });

  it('wipes everything on demand', async () => {
    await keepUser(PAUL);
    await localStore.write('space.one', 'x');
    await wipeLocal();

    expect(await localStore.read('space.one')).toBeNull();
    expect(await restoreUser()).toBeNull();
    expect(accountStore()).toBeUndefined();
  });

  it('does not hand over a device it could not claim', async () => {
    configureCore({
      ...base,
      localStore: {
        ...localStore,
        read: async () => {
          throw new Error('disk');
        },
      },
    });
    await keepUser(PAUL);

    expect(accountStore()).toBeUndefined();
  });

  it('is nobody on a device that keeps nothing', async () => {
    configureCore(base);
    await keepUser(PAUL);

    expect(await restoreUser()).toBeNull();
    expect(accountStore()).toBeUndefined();
  });
});
