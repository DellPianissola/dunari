import type { PasswordConfirmationPayload } from '@dunari/contracts/auth';
import type {
  ChangeFeed,
  ChangeOperation,
  PushChangesResult,
} from '@dunari/contracts/ledger';
import type {
  CreatedInvite,
  InviteView,
  SpaceView,
} from '@dunari/contracts/spaces';
import { api } from './client';

export type * from '@dunari/contracts/ledger';
export type * from '@dunari/contracts/spaces';

export function listSpaces(): Promise<SpaceView[]> {
  return api('/spaces');
}

export function deleteSpace(spaceId: string, password: string): Promise<void> {
  return api(`/spaces/${spaceId}`, {
    method: 'DELETE',
    body: { password } satisfies PasswordConfirmationPayload,
  });
}

export function pullChanges(
  spaceId: string,
  since: number,
): Promise<ChangeFeed> {
  return api(`/spaces/${spaceId}/changes?since=${since}`);
}

export function pushChanges(
  spaceId: string,
  operations: ChangeOperation[],
): Promise<PushChangesResult> {
  return api(`/spaces/${spaceId}/changes`, {
    method: 'POST',
    body: { operations },
  });
}

export function createInvite(spaceId: string): Promise<CreatedInvite> {
  return api(`/spaces/${spaceId}/invites`, { method: 'POST' });
}

export function listInvites(spaceId: string): Promise<InviteView[]> {
  return api(`/spaces/${spaceId}/invites`);
}

export function revokeInvite(spaceId: string, inviteId: string): Promise<void> {
  return api(`/spaces/${spaceId}/invites/${inviteId}`, { method: 'DELETE' });
}

export function redeemInvite(code: string): Promise<SpaceView> {
  return api('/invites/redeem', { method: 'POST', body: { code } });
}

export function endMembership(spaceId: string, userId: string): Promise<void> {
  return api(`/spaces/${spaceId}/members/${userId}`, { method: 'DELETE' });
}

export function transferOwnership(
  spaceId: string,
  userId: string,
): Promise<SpaceView> {
  return api(`/spaces/${spaceId}/owner`, { method: 'PUT', body: { userId } });
}
