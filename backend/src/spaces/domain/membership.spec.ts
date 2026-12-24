import shared from '../../../../shared/members.json';
import {
  departureRefusal,
  exitOf,
  MAX_ACTIVE_MEMBERS,
  type Member,
  ownerRefusal,
  transferRefusal,
} from './membership';

const OWNER = 'paul';
const MEMBER = 'chani';
const OTHER = 'stilgar';
const GONE = 'duncan';
const STRANGER = 'feyd';

const members: Member[] = [
  { userId: OWNER, role: 'OWNER', active: true },
  { userId: MEMBER, role: 'MEMBER', active: true },
  { userId: OTHER, role: 'MEMBER', active: true },
  { userId: GONE, role: 'MEMBER', active: false },
];

describe('membership', () => {
  it('matches the shared ceiling', () => {
    expect(MAX_ACTIVE_MEMBERS).toBe(shared.maxActive);
  });

  describe('owner only', () => {
    it.each([
      [OWNER, null],
      [MEMBER, 'not-owner'],
      [GONE, 'not-owner'],
      [STRANGER, 'not-owner'],
    ])('%s gets %s', (actor, refusal) => {
      expect(ownerRefusal(members, actor)).toBe(refusal);
    });

    it('does not count an owner who left', () => {
      const left: Member[] = [{ userId: OWNER, role: 'OWNER', active: false }];
      expect(ownerRefusal(left, OWNER)).toBe('not-owner');
    });
  });

  describe('leaving and removing', () => {
    it.each([
      ['a member leaves', MEMBER, MEMBER, null],
      ['the owner removes a member', OWNER, MEMBER, null],
      ['the only owner leaves', OWNER, OWNER, 'last-owner'],
      ['a member removes another', MEMBER, OTHER, 'not-owner'],
      ['a member removes the owner', MEMBER, OWNER, 'not-owner'],
      ['the owner removes who already left', OWNER, GONE, 'member-not-found'],
      ['the owner removes a stranger', OWNER, STRANGER, 'member-not-found'],
      ['who already left leaves again', GONE, GONE, 'member-not-found'],
      ['who already left removes a member', GONE, MEMBER, 'not-owner'],
    ])('%s', (_, actor, target, refusal) => {
      expect(departureRefusal(members, actor, target)).toBe(refusal);
    });

    it('lets an owner leave while another owner stays', () => {
      const two: Member[] = [
        ...members,
        { userId: STRANGER, role: 'OWNER', active: true },
      ];
      expect(departureRefusal(two, OWNER, OWNER)).toBeNull();
    });

    it('does not count an owner who left as the one who stays', () => {
      const two: Member[] = [
        ...members,
        { userId: STRANGER, role: 'OWNER', active: false },
      ];
      expect(departureRefusal(two, OWNER, OWNER)).toBe('last-owner');
    });
  });

  describe('handing the ownership over', () => {
    it.each([
      ['to a member', OWNER, MEMBER, null],
      ['to oneself', OWNER, OWNER, 'already-owner'],
      ['to who left', OWNER, GONE, 'member-not-found'],
      ['to a stranger', OWNER, STRANGER, 'member-not-found'],
      ['by a member', MEMBER, OTHER, 'not-owner'],
      ['by a member to oneself', MEMBER, MEMBER, 'not-owner'],
    ])('%s', (_, actor, target, refusal) => {
      expect(transferRefusal(members, actor, target)).toBe(refusal);
    });
  });

  describe('closing an account', () => {
    it('hands the space of an owner to who joined first', () => {
      expect(exitOf(members, OWNER)).toEqual({ kind: 'leave', heirId: MEMBER });
    });

    it('only leaves when the owner stays', () => {
      expect(exitOf(members, MEMBER)).toEqual({ kind: 'leave', heirId: null });
    });

    it('deletes the space when only who already left would remain', () => {
      const alone = members.filter(({ userId }) =>
        [OWNER, GONE].includes(userId),
      );
      expect(exitOf(alone, OWNER)).toEqual({ kind: 'delete' });
    });
  });
});
