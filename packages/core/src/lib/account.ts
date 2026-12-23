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
  toForgot: 'Esqueci minha senha',
  forgotTitle: 'Recuperar senha',
  forgotLead: 'Enviamos um link para você criar uma senha nova.',
  forgotSubmit: 'Enviar link',
  forgotSent:
    'Se houver uma conta com este e-mail, o link chega em instantes. Ele abre no navegador.',
  backToSignIn: 'Voltar para entrar',
  resetTitle: 'Nova senha',
  resetLead: 'Escolha a senha que você vai usar daqui em diante.',
  newPassword: 'Nova senha',
  resetSubmit: 'Salvar senha',
  resetDone: 'Senha alterada. Entre com a nova senha.',
  confirmTitle: 'Confirmar e-mail',
  confirming: 'Confirmando seu e-mail…',
  confirmed: 'E-mail confirmado.',
  continue: 'Continuar',
  linkInvalid: 'Link inválido ou vencido. Peça um novo.',
  resendLead: 'Informe o e-mail da conta para receber outro link.',
  unconfirmed: 'Confirme seu e-mail pelo link que enviamos.',
  resend: 'Reenviar e-mail',
  resent: 'Se o endereço estiver certo, o e-mail chega em instantes.',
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
