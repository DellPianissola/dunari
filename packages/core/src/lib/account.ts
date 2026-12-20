import { unsentChanges } from './screens';

export const ACCOUNT_TEXTS = {
  signInTitle: 'Entrar',
  signInLead: 'Continue de onde parou.',
  signUpTitle: 'Criar conta',
  signUpLead: 'Leva menos de um minuto.',
  name: 'Nome',
  email: 'E-mail',
  password: 'Senha',
  showPassword: 'Mostrar senha',
  hidePassword: 'Esconder senha',
  signIn: 'Entrar',
  signUp: 'Criar conta',
  toSignUp: 'Criar uma conta',
  toSignIn: 'Já tenho conta',
  signOut: 'Sair',
  signOutUnsentTitle: 'Sair sem enviar?',
  signOutAnyway: 'Sair mesmo assim',
  cancel: 'Cancelar',
  createdButSignedOut: 'Conta criada. Entre com seu e-mail e senha.',
  unreachableTitle: 'Sem conexão',
  unreachableLead: 'Não foi possível falar com o servidor.',
  retry: 'Tentar de novo',
} as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailLooksValid(email: string): boolean {
  return EMAIL.test(email.trim());
}

export function signOutWarning(pending: number): string | null {
  return pending > 0
    ? `${unsentChanges(pending)} Sair agora descarta o que não foi enviado.`
    : null;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = [parts[0]?.[0], parts.length > 1 ? parts.at(-1)?.[0] : ''];
  return letters.join('').toUpperCase();
}
