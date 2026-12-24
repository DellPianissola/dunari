export const APP_TEXTS = {
  wordmark: 'DUNARI',
  greeting: (name: string) => `Olá, ${name}`,
  account: 'Conta',
  back: 'Voltar',
  close: 'Fechar',
  choose: 'Escolher',
  any: 'Todos',
  anyFeminine: 'Todas',
  requirement: (label: string, met: boolean) =>
    `${label}: ${met ? 'atendido' : 'pendente'}`,
} as const;
