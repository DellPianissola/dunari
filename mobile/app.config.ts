import type { ExpoConfig } from 'expo/config';
import identity from '../brand/app-identity.json';
import tokens from '../brand/tokens.json';
import { version } from './package.json';

const isDevelopment = process.env.APP_VARIANT === 'development';
const RELEASE_PROFILES = ['preview', 'production'];
const URLS = ['EXPO_PUBLIC_API_URL', 'EXPO_PUBLIC_WEB_URL'];

function requireReleaseUrls(env: Record<string, string | undefined>): void {
  const profile = env.EAS_BUILD_PROFILE;
  if (!profile || !RELEASE_PROFILES.includes(profile)) return;
  const missing = URLS.filter((name) => !env[name]?.startsWith('https://'));
  if (missing.length > 0) {
    throw new Error(
      `O perfil ${profile} exige ${missing.join(' e ')} com https:// (docs/runbooks/lojas.md).`,
    );
  }
}

requireReleaseUrls(process.env);

const appId = isDevelopment ? `${identity.appId}.dev` : identity.appId;

const SPLASH_MARK_WIDTH = 140;

const config: ExpoConfig = {
  name: isDevelopment ? `${identity.name} (dev)` : identity.name,
  slug: 'dunari',
  owner: 'dellpianissola',
  extra: {
    eas: { projectId: '904c6c9a-de0b-4e6a-9509-e1654e65ca88' },
  },
  scheme: isDevelopment ? `${identity.scheme}-dev` : identity.scheme,
  version,
  orientation: 'portrait',
  experiments: { reactCompiler: true },
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: appId,
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
  },
  android: {
    package: appId,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: tokens.light.background,
    },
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
        image: './assets/splash-icon.png',
        imageWidth: SPLASH_MARK_WIDTH,
        backgroundColor: tokens.light.background,
        dark: {
          image: './assets/splash-icon-dark.png',
          backgroundColor: tokens.dark.background,
        },
      },
    ],
  ],
};

export default config;
