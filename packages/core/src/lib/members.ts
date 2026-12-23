import type {
  InviteView,
  SpaceMemberView,
  SpaceView,
} from '@dunari/contracts/spaces';
import { activeMembers } from './ledger';
import { INVITE_CODE, MEMBER_LIMITS } from './limits';
import { unsentChanges } from './screens';
import { counted } from './text';

export const MEMBER_TEXTS = {
  open: 'Pessoas',
  lead: 'Quem divide este espaço. Os lançamentos são do espaço, não de quem lançou.',
  owner: 'Dono',
  you: 'você',
  invite: 'Convidar alguém',
  inviteLead: `Gere um código e passe para a pessoa. Ele vale por ${counted(INVITE_CODE.validDays, 'dia', 'dias')} e serve uma vez.`,
  newInvite: 'Gerar código',
  inviteCode: 'Código do convite',
  inviteOnce: 'Anote agora: o código não aparece de novo.',
  copy: 'Copiar código',
  copied: 'Código copiado',
  share: 'Compartilhar código',
  pending: 'Convites em aberto',
  revoke: 'Cancelar convite',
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
  joinLead: 'Digite o código que você recebeu.',
  code: 'Código',
  codePlaceholder: 'Ex.: K7MQ-2XHB',
  redeem: 'Entrar no espaço',
  codeInvalid: 'Informe o código do convite',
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
        a.member.name.localeCompare(b.member.name, 'pt-BR'),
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

const twoDigits = (value: number): string => String(value).padStart(2, '0');

export function inviteExpiry(invite: InviteView): string {
  const expires = new Date(invite.expiresAt);
  const day = twoDigits(expires.getDate());
  const month = twoDigits(expires.getMonth() + 1);
  return `Vale até ${day}/${month}/${expires.getFullYear()}`;
}

export function unsentHold(pending: number): string | null {
  return pending > 0
    ? `${unsentChanges(pending)} Espere o envio para trocar, entrar ou sair de um espaço.`
    : null;
}
