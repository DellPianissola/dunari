import { randomUUID } from 'node:crypto';
import { configureCore, createMemoryTokenStorage } from './src/runtime';

configureCore({
  apiUrl: 'http://localhost:3100',
  notify: () => {},
  session: 'body',
  tokenStorage: createMemoryTokenStorage(),
  randomUuid: randomUUID,
});
