export type SpaceRole = 'OWNER' | 'MEMBER';

export interface SpaceMemberView {
  userId: string;
  name: string;
  role: SpaceRole;
  active: boolean;
}

export interface SpaceView {
  id: string;
  name: string;
  role: SpaceRole;
  members: SpaceMemberView[];
}

export interface InviteView {
  id: string;
  expiresAt: string;
}

export interface CreatedInvite extends InviteView {
  code: string;
}

export interface RedeemInvitePayload {
  code: string;
}

export interface TransferOwnershipPayload {
  userId: string;
}
