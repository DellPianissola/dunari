export const SESSION_HINT = 'dunari.session';

export function rememberSession(open: boolean): void {
  try {
    if (open) window.localStorage.setItem(SESSION_HINT, '1');
    else window.localStorage.removeItem(SESSION_HINT);
  } catch {
    return;
  }
}
