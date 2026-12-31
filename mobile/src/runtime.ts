import { Alert, AppState } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { configureCore } from '@dunari/core/runtime';
import { loadHiddenValues } from '@dunari/core/sync/hiddenValues';
import { onReconnect } from './connectivity';
import { createLocalStore } from './storage/localStore';
import { createPreferences } from './storage/preferences';

const REFRESH_TOKEN_KEY = 'dunari.refreshToken';

const apiUrl = process.env.EXPO_PUBLIC_API_URL;
if (!apiUrl) {
  throw new Error('EXPO_PUBLIC_API_URL não definido (mobile/.env.local).');
}

configureCore({
  apiUrl,
  notify: (title, message) => Alert.alert(title, message),
  session: 'body',
  tokenStorage: {
    get: () => SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
    set: (token) => SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token),
    clear: () => SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
  },
  randomUuid: () => Crypto.randomUUID(),
  localStore: createLocalStore(),
  preferences: createPreferences(),
  onForeground: (listener) => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') listener();
    });
    return () => subscription.remove();
  },
  onReconnect,
});
void loadHiddenValues();
