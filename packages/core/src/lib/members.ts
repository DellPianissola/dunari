import type { SpaceMemberView, SpaceView } from '@dunari/contracts/spaces';
import { fragmentParam } from './accountLinks';
import { activeMembers } from './ledger';
import { INVITE_CODE, MEMBER_LIMITS } from './limits';
import { unsentChanges } from './screens';
import { compareText, counted } from './text';

export const MEMBER_TEXTS = {
  open: 'Pessoas',
  lead: 'Os lançamentos são do espaço, não de quem lançou.',
  owner: 'Dono',
  you: 'você',
  invite: 'Convidar alguém',
  inviteLead: `O código vale por ${counted(INVITE_CODE.validHours, 'hora', 'horas')} e serve uma vez.`,
  newInvite: 'Gerar código',
  inviteCode: 'Código do convite',
  inviteOnce: 'Anote agora: o código não aparece de novo.',
  copy: 'Copiar código',
  copied: 'Código copiado',
  copyLink: 'Copiar link',
  linkCopied: 'Link copiado',
  share: 'Compartilhar convite',
  full: `O espaço já tem ${MEMBER_LIMITS.maxActive} pessoas, que é o máximo.`,
  remove: 'Remover do espaço',
  confirmRemove: 'Remover',
  removeHint:
    'A pessoa perde o acesso na hora. O que ela lançou continua no espaço.',
  transfer: 'Passar a posse',
  confirmTransfer: 'Passar a posse',
  transferHint: 'Você deixa de ser o dono e continua no espaço.',
  leave: 'Sair do espaço',
  confirmLeave: 'Sair',
  leaveHint:
    'Você perde o acesso na hora, inclusive ao que lançou. Os dados ficam no espaço.',
  ownerStays: 'Você é o dono. Passe a posse antes de sair.',
  aloneStays: 'Só você está neste espaço: não há para quem passar a posse.',
  join: 'Entrar com um convite',
  code: 'Código',
  codePlaceholder: 'Ex.: K7MQ-2XHB',
  redeem: 'Entrar no espaço',
  joined: 'Você entrou no espaço',
  spaces: 'Espaços',
  current: 'aberto',
  switchTo: 'Abrir',
} as const;

const SEPARATORS = /[\s-]/g;
const GROUP = INVITE_CODE.length / 2;

export function normalizeInviteCode(input: string): string | null {
  const code = input.replace(SEPARATORS, '').toUpperCase();
  return code.length === INVITE_CODE.length &&
    [...code].every((letter) => INVITE_CODE.alphabet.includes(letter))
    ? code
    : null;
}

export function writtenCode(code: string): string {
  return `${code.slice(0, GROUP)}-${code.slice(GROUP)}`;
}

export const INVITE_LINK = { path: '/convite', param: 'codigo' } as const;

export function inviteLink(origin: string, code: string): string {
  return `${origin}${INVITE_LINK.path}#${INVITE_LINK.param}=${code}`;
}

export function inviteCodeFromFragment(fragment: string): string | null {
  const written = fragmentParam(fragment, INVITE_LINK.param);
  return written ? normalizeInviteCode(written) : null;
}

export function inviteMessage(origin: string | null, code: string): string {
  const written = writtenCode(code);
  return origin
    ? `${inviteLink(origin, code)}\n${MEMBER_TEXTS.code}: ${written}`
    : written;
}

export interface MemberRow {
  member: SpaceMemberView;
  self: boolean;
  caption: string | null;
  manageable: boolean;
}

export function memberRows(space: SpaceView, selfId: string): MemberRow[] {
  return activeMembers(space.members)
    .map((member) => {
      const self = member.userId === selfId;
      const owner = member.role === 'OWNER';
      const tags = [
        owner ? MEMBER_TEXTS.owner : null,
        self ? MEMBER_TEXTS.you : null,
      ].filter(Boolean);
      return {
        member,
        self,
        caption: tags.length > 0 ? tags.join(' · ') : null,
        manageable: space.role === 'OWNER' && !self,
      };
    })
    .sort(
      (a, b) =>
        Number(b.member.role === 'OWNER') - Number(a.member.role === 'OWNER') ||
        compareText(a.member.name, b.member.name),
    );
}

export function isOwner(space: SpaceView): boolean {
  return space.role === 'OWNER';
}

export function isFullSpace(space: SpaceView): boolean {
  return activeMembers(space.members).length >= MEMBER_LIMITS.maxActive;
}

export function leaveRefusal(space: SpaceView): string | null {
  if (!isOwner(space)) return null;
  return activeMembers(space.members).length > 1
    ? MEMBER_TEXTS.ownerStays
    : MEMBER_TEXTS.aloneStays;
}

export function unsentHold(pending: number): string | null {
  return pending > 0
    ? `${unsentChanges(pending)} Espere o envio para trocar, entrar ou sair de um espaço.`
    : null;
}
