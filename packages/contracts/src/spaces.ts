export type SpaceRole = 'OWNER' | 'MEMBER';

export interface SpaceMemberView {
  userId: string;
  name: string;
  role: SpaceRole;
}

export interface SpaceView {
  id: string;
  name: string;
  role: SpaceRole;
  members: SpaceMemberView[];
}
