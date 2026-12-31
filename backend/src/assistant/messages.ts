export const ASSISTANT_OFF = 'O Khazin está indisponível no momento.';
export const CONSENT_REQUIRED =
  'Aceite o envio dos dados ao Khazin antes de conversar.';
export const MEMBERS_MUST_CONSENT =
  'Todas as pessoas do espaço precisam aceitar antes de o Khazin ler os lançamentos.';
export const INVALID_CONVERSATION = 'Conversa inválida.';
export const STILL_ANSWERING =
  'O Khazin ainda está terminando a resposta anterior.';
export const TOO_FAST = 'Muitas perguntas em pouco tempo. Espere um minuto.';
export const ASSISTANT_FAILED =
  'O Khazin não conseguiu responder. Tente de novo.';
export const monthlyLimitReached = (resetsOn: string) =>
  `Você atingiu o limite do Khazin neste mês. Ele volta em ${resetsOn
    .split('-')
    .reverse()
    .join('/')}.`;
