import type { ExpoConfig } from 'expo/config';
import identity from '../brand/app-identity.json';
import tokens from '../brand/tokens.json';
import { version } from './package.json';

const isDevelopment = process.env.APP_VARIANT === 'development';
const appId = isDevelopment ? `${identity.appId}.dev` : identity.appId;

const config: ExpoConfig = {
  name: isDevelopment ? `${identity.name} (dev)` : identity.name,
  slug: 'dunari',
  scheme: isDevelopment ? `${identity.scheme}-dev` : identity.scheme,
  version,
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: appId,
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
  },
  android: {
    package: appId,
    allowBackup: false,
  },
  plugins: [
    'expo-font',
    'expo-router',
    'expo-system-ui',
    ['expo-secure-store', { faceIDPermission: false }],
    [
      'expo-splash-screen',
      {
        backgroundColor: tokens.light.background,
        dark: { backgroundColor: tokens.dark.background },
      },
    ],
  ],
};

export default config;
