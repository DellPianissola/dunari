export const ACCOUNT_LINKS = {
  confirmEmailPath: '/confirmar-email',
  resetPasswordPath: '/redefinir-senha',
  tokenParam: 'token',
} as const;

export function fragmentParam(fragment: string, name: string): string | null {
  return new URLSearchParams(fragment.replace(/^#/, '')).get(name) || null;
}

export function tokenFromFragment(fragment: string): string | null {
  return fragmentParam(fragment, ACCOUNT_LINKS.tokenParam);
}
