import { randomInt } from 'node:crypto';
import { HOUR_MS } from '../../common/duration';
import { MAX_ACTIVE_MEMBERS } from './membership';

export const INVITE_CODE = {
  length: 8,
  alphabet: '23456789ABCDEFGHJKLMNPQRSTUVWXYZ',
  validHours: 24,
} as const;

const SEPARATORS = /[\s-]/g;
const WELL_FORMED = new RegExp(
  `^[${INVITE_CODE.alphabet}]{${INVITE_CODE.length}}$`,
);

export function newInviteCode(): string {
  return Array.from(
    { length: INVITE_CODE.length },
    () => INVITE_CODE.alphabet[randomInt(INVITE_CODE.alphabet.length)],
  ).join('');
}

export function normalizeInviteCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const code = input.replace(SEPARATORS, '').toUpperCase();
  return WELL_FORMED.test(code) ? code : null;
}

export function inviteExpiry(now: Date): Date {
  return new Date(now.getTime() + INVITE_CODE.validHours * HOUR_MS);
}

export type RedeemOutcome =
  'joined' | 'unknown' | 'revoked' | 'used' | 'expired' | 'member' | 'full';

export type RedeemRefusal = Exclude<RedeemOutcome, 'joined'>;

export const REDEEM_REFUSALS: Record<RedeemRefusal, string> = {
  unknown: 'Convite não encontrado.',
  revoked: 'Este convite foi cancelado.',
  used: 'Este convite já foi usado.',
  expired: 'Este convite expirou.',
  member: 'Você já participa deste espaço.',
  full: `Este espaço já tem ${MAX_ACTIVE_MEMBERS} pessoas, que é o máximo.`,
};
