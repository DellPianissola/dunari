import { Linking } from 'react-native';

const webUrl = process.env.EXPO_PUBLIC_WEB_URL;

export const webOrigin = webUrl || null;
export const webPageAvailable = webOrigin !== null;
export const webSite = webOrigin ? new URL(webOrigin).host : null;

export function openWebPage(path: string): void {
  void Linking.openURL(`${webUrl}${path}`).catch(() => undefined);
}
