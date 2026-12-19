import type { ExpoConfig } from 'expo/config';
import identity from '../brand/app-identity.json';
import tokens from '../brand/tokens.json';
import { version } from './package.json';

// The development build takes its own id so it installs beside the store app.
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
    // The offline copy holds the household's finances: it stays out of device and cloud backups.
    allowBackup: false,
  },
  plugins: [
    'expo-font',
    'expo-router',
    'expo-system-ui',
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
