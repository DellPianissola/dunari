const {
  configureCore,
  createMemoryTokenStorage,
} = require('@dunari/core/runtime');

let uuid = 0;

configureCore({
  apiUrl: 'http://localhost:3100',
  notify: () => {},
  session: 'body',
  tokenStorage: createMemoryTokenStorage(),
  randomUuid: () => `test-uuid-${++uuid}`,
});

jest.mock('expo-network', () => ({
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
  getNetworkStateAsync: jest.fn(async () => ({
    isConnected: true,
    isInternetReachable: true,
  })),
}));
require('react-native').AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(
  true,
);
process.env.EXPO_PUBLIC_WEB_URL = 'https://dunari.test';
