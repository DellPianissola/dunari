export const ACCOUNT_LINKS = {
  confirmEmailPath: '/confirmar-email',
  resetPasswordPath: '/redefinir-senha',
  tokenParam: 'token',
} as const;

export function accountLink(
  baseUrl: string,
  path: string,
  token: string,
): string {
  const fragment = new URLSearchParams({ [ACCOUNT_LINKS.tokenParam]: token });
  return `${baseUrl.replace(/\/+$/, '')}${path}#${fragment.toString()}`;
}
