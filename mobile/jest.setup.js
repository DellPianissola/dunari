const { configureCore } = require('@dunari/core/runtime');

configureCore({
  apiUrl: 'http://localhost:3100',
  notify: () => {},
});
