import { HOUR_MS, MINUTE_MS } from '../../common/duration';

export interface AccountMessage {
  subject: string;
  text: string;
}

export interface AccountMessageInput {
  name: string;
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

function body(name: string, lines: string[]): string {
  return [`Olá, ${name}.`, ...lines, 'Dunari'].join('\n\n');
}

export function confirmationMessage({
  name,
  link,
  validForMs,
}: AccountMessageInput): AccountMessage {
  return {
    subject: 'Confirme seu e-mail no Dunari',
    text: body(name, [
      'Para confirmar que este e-mail é seu, abra o link abaixo:',
      link,
      `O link vale por ${validFor(validForMs)} e só pode ser usado uma vez.`,
      'Se você não criou uma conta no Dunari, ignore esta mensagem.',
    ]),
  };
}

export function passwordResetMessage({
  name,
  link,
  validForMs,
}: AccountMessageInput): AccountMessage {
  return {
    subject: 'Redefina sua senha do Dunari',
    text: body(name, [
      'Recebemos um pedido para redefinir a senha da sua conta. Para escolher uma senha nova, abra o link abaixo:',
      link,
      `O link vale por ${validFor(validForMs)} e só pode ser usado uma vez.`,
      'Se você não fez este pedido, ignore esta mensagem: sua senha continua a mesma.',
    ]),
  };
}
