import { Linking } from 'react-native';

const webUrl = process.env.EXPO_PUBLIC_WEB_URL;

export const webPageAvailable = Boolean(webUrl);

export function openWebPage(path: string): void {
  void Linking.openURL(`${webUrl}${path}`).catch(() => undefined);
}
