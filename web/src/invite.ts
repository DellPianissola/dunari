import { INVITE_LINK, inviteCodeFromFragment } from '@dunari/core/lib/members';

let waiting: string | null = null;

export function keepInviteLink(): void {
  const { pathname, hash } = window.location;
  if (pathname.replace(/\/+$/, '') !== INVITE_LINK.path) return;
  waiting = inviteCodeFromFragment(hash);
}

export function takeInvite(): string | null {
  const code = waiting;
  waiting = null;
  return code;
}
