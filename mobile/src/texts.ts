export const APP_TEXTS = {
  wordmark: 'DUNARI',
  greeting: (name: string) => `Olá, ${name}`,
  account: 'Conta',
  close: 'Fechar',
  requirement: (label: string, met: boolean) =>
    `${label}: ${met ? 'atendido' : 'pendente'}`,
} as const;
