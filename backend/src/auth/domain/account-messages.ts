import { HOUR_MS, MINUTE_MS } from '../../common/duration';
import { type MailBody, renderMail } from '../../mail/layout';

export interface AccountMessage extends MailBody {
  subject: string;
}

export interface AccountMessageInput {
  webUrl: string;
  link: string;
  validForMs: number;
}

export function validFor(ms: number): string {
  if (ms % HOUR_MS === 0) {
    const hours = ms / HOUR_MS;
    return hours === 1 ? '1 hora' : `${hours} horas`;
  }
  const minutes = Math.round(ms / MINUTE_MS);
  return minutes === 1 ? '1 minuto' : `${minutes} minutos`;
}

const validity = (ms: number): string =>
  `O link vale por ${validFor(ms)} e só pode ser usado uma vez.`;

export function confirmationMessage({
  webUrl,
  link,
  validForMs,
}: AccountMessageInput): AccountMessage {
  return {
    subject: 'Confirme seu e-mail no Dunari',
    ...renderMail({
      webUrl,
      title: 'Confirme seu e-mail',
      paragraphs: ['Falta só confirmar que este e-mail é seu.'],
      action: { label: 'Confirmar e-mail', link },
      validity: validity(validForMs),
      footnote: 'Se você não criou uma conta no Dunari, ignore esta mensagem.',
    }),
  };
}

export function passwordResetMessage({
  webUrl,
  link,
  validForMs,
}: AccountMessageInput): AccountMessage {
  return {
    subject: 'Redefina sua senha do Dunari',
    ...renderMail({
      webUrl,
      title: 'Redefina sua senha',
      paragraphs: ['Recebemos um pedido para redefinir a senha da sua conta.'],
      action: { label: 'Escolher senha nova', link },
      validity: validity(validForMs),
      footnote:
        'Se você não fez este pedido, ignore esta mensagem: sua senha continua a mesma.',
    }),
  };
}
