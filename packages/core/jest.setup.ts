import { configureCore } from './src/runtime';

configureCore({
  apiUrl: 'http://localhost:3100',
  notify: () => {},
});
