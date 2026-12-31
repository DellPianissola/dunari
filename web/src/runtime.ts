import { notifications } from '@mantine/notifications';
import {
  configureCore,
  type CoreConfig,
  createMemoryTokenStorage,
  type LocalStore,
} from '@dunari/core/runtime';
import { loadHiddenValues } from '@dunari/core/sync/hiddenValues';

const API_URL = '/api';
const PREFERENCE = 'dunari.pref.';

const preferences: LocalStore = {
  read: async (key) => window.localStorage.getItem(PREFERENCE + key),
  write: async (key, value) =>
    window.localStorage.setItem(PREFERENCE + key, value),
  remove: async (key) => window.localStorage.removeItem(PREFERENCE + key),
  clear: async () =>
    Object.keys(window.localStorage)
      .filter((key) => key.startsWith(PREFERENCE))
      .forEach((key) => window.localStorage.removeItem(key)),
};

export const webConfig: CoreConfig = {
  apiUrl: API_URL,
  notify: (title, message) => notifications.show({ title, message }),
  session: 'cookie',
  tokenStorage: createMemoryTokenStorage(),
  randomUuid: () => crypto.randomUUID(),
  preferences,
  onForeground: (listener) => {
    const onChange = () => {
      if (document.visibilityState === 'visible') listener();
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  },
  onReconnect: (listener) => {
    window.addEventListener('online', listener);
    return () => window.removeEventListener('online', listener);
  },
};

configureCore(webConfig);
void loadHiddenValues();
