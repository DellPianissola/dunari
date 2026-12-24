export const ACCOUNT_LINKS = {
  confirmEmailPath: '/confirmar-email',
  resetPasswordPath: '/redefinir-senha',
  tokenParam: 'token',
} as const;

export function tokenFromFragment(fragment: string): string | null {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  return params.get(ACCOUNT_LINKS.tokenParam) || null;
}
