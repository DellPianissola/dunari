import shared from '../../../../shared/invite-code.json';
import {
  INVITE_CODE,
  inviteExpiry,
  newInviteCode,
  normalizeInviteCode,
  REDEEM_REFUSALS,
} from './invite-code';

describe('invite code', () => {
  it('matches the shared contract', () => {
    expect(INVITE_CODE.length).toBe(shared.length);
    expect(INVITE_CODE.alphabet).toBe(shared.alphabet);
    expect(INVITE_CODE.validHours).toBe(shared.validHours);
  });

  it.each(shared.cases)('reads "$input" as $code', ({ input, code }) => {
    expect(normalizeInviteCode(input)).toBe(code);
  });

  it.each([undefined, null, 42, {}])('refuses %p', (input) => {
    expect(normalizeInviteCode(input)).toBeNull();
  });

  it('draws a code the reader accepts, from the whole alphabet', () => {
    const drawn = Array.from({ length: 200 }, () => newInviteCode());
    for (const code of drawn) expect(normalizeInviteCode(code)).toBe(code);
    expect(new Set(drawn).size).toBe(drawn.length);
    expect(new Set(drawn.join('')).size).toBe(INVITE_CODE.alphabet.length);
  });

  it('expires after the shared number of hours', () => {
    const now = new Date('2026-12-21T12:00:00Z');
    expect(inviteExpiry(now)).toEqual(new Date('2026-12-22T12:00:00Z'));
  });

  it('has a refusal in Portuguese for every outcome but joining', () => {
    expect(Object.keys(REDEEM_REFUSALS).sort()).toEqual(
      ['expired', 'full', 'member', 'revoked', 'unknown', 'used'].sort(),
    );
  });
});
