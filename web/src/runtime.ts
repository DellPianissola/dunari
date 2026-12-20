import { notifications } from '@mantine/notifications';
import {
  configureCore,
  type CoreConfig,
  createMemoryTokenStorage,
} from '@dunari/core/runtime';

const API_URL = '/api';

export const webConfig: CoreConfig = {
  apiUrl: API_URL,
  notify: (title, message) => notifications.show({ title, message }),
  session: 'cookie',
  tokenStorage: createMemoryTokenStorage(),
  randomUuid: () => crypto.randomUUID(),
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
