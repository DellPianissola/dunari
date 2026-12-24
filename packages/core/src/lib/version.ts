const UNKNOWN = '—';

export const appRelease = (app: string): string => `versão ${app}`;

export const webRelease = (web: string, api: string | null): string =>
  `web ${web} · api ${api ?? UNKNOWN}`;
