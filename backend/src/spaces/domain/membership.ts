export const MAX_ACTIVE_MEMBERS = 10;

export type SpaceRole = 'OWNER' | 'MEMBER';

export interface Member {
  userId: string;
  role: SpaceRole;
  active: boolean;
}

export type MembershipRefusal =
  'not-owner' | 'member-not-found' | 'last-owner' | 'already-owner';

export const MEMBERSHIP_REFUSALS: Record<MembershipRefusal, string> = {
  'not-owner': 'Só o dono do espaço pode fazer isso.',
  'member-not-found': 'Pessoa não encontrada neste espaço.',
  'last-owner': 'Você é o único dono. Transfira a posse antes de sair.',
  'already-owner': 'Você já é o dono deste espaço.',
};

const activeOf = (members: Member[], userId: string): Member | undefined =>
  members.find((member) => member.active && member.userId === userId);

export function ownerRefusal(
  members: Member[],
  actorId: string,
): MembershipRefusal | null {
  return activeOf(members, actorId)?.role === 'OWNER' ? null : 'not-owner';
}

export function departureRefusal(
  members: Member[],
  actorId: string,
  targetId: string,
): MembershipRefusal | null {
  if (actorId !== targetId && ownerRefusal(members, actorId)) {
    return 'not-owner';
  }
  const target = activeOf(members, targetId);
  if (!target) return 'member-not-found';
  const anotherOwnerStays = members.some(
    (member) =>
      member.active && member.role === 'OWNER' && member.userId !== targetId,
  );
  return target.role === 'OWNER' && !anotherOwnerStays ? 'last-owner' : null;
}

export type SpaceExit =
  { kind: 'delete' } | { kind: 'leave'; heirId: string | null };

export function exitOf(byJoinDate: Member[], userId: string): SpaceExit {
  const others = byJoinDate.filter(
    (member) => member.active && member.userId !== userId,
  );
  if (others.length === 0) return { kind: 'delete' };
  const ownerStays = others.some(({ role }) => role === 'OWNER');
  return { kind: 'leave', heirId: ownerStays ? null : others[0].userId };
}

export function transferRefusal(
  members: Member[],
  actorId: string,
  targetId: string,
): MembershipRefusal | null {
  if (ownerRefusal(members, actorId)) return 'not-owner';
  if (actorId === targetId) return 'already-owner';
  return activeOf(members, targetId) ? null : 'member-not-found';
}
