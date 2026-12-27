import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import request from 'supertest';
import shared from '../../shared/invite-code.json';
import limits from '../../shared/members.json';
import { HOUR_MS } from '../src/common/duration';
import { hashSecret } from '../src/common/secret';
import { REDEEM_REFUSALS } from '../src/spaces/domain/invite-code';
import { MEMBERSHIP_REFUSALS } from '../src/spaces/domain/membership';
import { SPACE_NOT_FOUND } from '../src/spaces/space-member.guard';
import { bearer, registerUser, type TestUser } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';
import { putExpense, putIncome } from './ledger-fixtures';
import { firstCategoryId, pullChanges, pushChanges } from './ledger-helper';
import { withOwner } from './owner-db';
import {
  createInvite,
  endMembership,
  joinSpace,
  redeemInvite,
  spacesOf,
  transferOwnership,
} from './space-helper';

describe('members, invites and leaving', () => {
  let context: TestContext;
  let owner: TestUser;
  let guest: TestUser;
  const server = () => context.app.getHttpServer();

  const invites = (user: TestUser, spaceId = owner.spaceId) =>
    request(server())
      .get(`/spaces/${spaceId}/invites`)
      .set('Authorization', bearer(user));
  const revoke = (user: TestUser, inviteId: string) =>
    request(server())
      .delete(`/spaces/${owner.spaceId}/invites/${inviteId}`)
      .set('Authorization', bearer(user));
  const sharedSpace = async (user: TestUser) =>
    (await spacesOf(context.app, user)).find(
      (space) => space.id === owner.spaceId,
    );
  const fillUpTo = (activeMembers: number) =>
    withOwner(async (db) => {
      const active = await db.spaceMember.count({
        where: { spaceId: owner.spaceId, leftAt: null },
      });
      for (let extra = active; extra < activeMembers; extra += 1) {
        const user = await db.user.create({
          data: {
            name: 'Fremen',
            email: `${randomUUID()}@dunari.test`,
            passwordHash: 'x',
          },
        });
        await db.spaceMember.create({
          data: { spaceId: owner.spaceId, userId: user.id, role: 'MEMBER' },
        });
      }
    });

  beforeAll(async () => {
    context = await createTestApp();
  });
  afterAll(() => context.app.close());
  beforeEach(async () => {
    owner = await registerUser(context.app, 'Paul');
    guest = await registerUser(context.app, 'Chani');
  });

  describe('invite', () => {
    it('gives the owner a code of the shared shape, valid for the shared hours, kept only as a hash', async () => {
      const before = Date.now();
      const invite = await createInvite(context.app, owner);
      expect(invite.code).toMatch(
        new RegExp(`^[${shared.alphabet}]{${shared.length}}$`),
      );
      const lifetime = new Date(invite.expiresAt).getTime() - before;
      expect(lifetime).toBeGreaterThanOrEqual(shared.validHours * HOUR_MS);
      expect(lifetime).toBeLessThan(shared.validHours * HOUR_MS + 60_000);

      const [row] = await withOwner(
        (db) =>
          db.$queryRaw<
            Record<string, unknown>[]
          >`SELECT * FROM space_invites WHERE id = ${invite.id}::uuid`,
      );
      expect(row.code_hash).toBe(hashSecret(invite.code));
      expect(JSON.stringify(row)).not.toContain(invite.code);
    });

    it('lists the invites still waiting, without the code, and drops a revoked one', async () => {
      const first = await createInvite(context.app, owner);
      const second = await createInvite(context.app, owner);
      const waiting = await invites(owner).expect(200);
      expect(waiting.body).toEqual([
        { id: first.id, expiresAt: first.expiresAt },
        { id: second.id, expiresAt: second.expiresAt },
      ]);

      await revoke(owner, first.id).expect(204);
      const left = await invites(owner).expect(200);
      expect(left.body).toEqual([
        { id: second.id, expiresAt: second.expiresAt },
      ]);
      const again = await revoke(owner, first.id).expect(404);
      expect(again.body).toMatchObject({ message: REDEEM_REFUSALS.unknown });
      await revoke(owner, 'not-a-uuid').expect(404);
      await revoke(owner, randomUUID()).expect(404);
    });

    it('leaves out of the list an invite that was used or expired', async () => {
      const used = await createInvite(context.app, owner);
      const expired = await createInvite(context.app, owner);
      await redeemInvite(context.app, guest, used.code).expect(200);
      await withOwner((db) =>
        db.spaceInvite.update({
          where: { id: expired.id },
          data: { expiresAt: new Date(Date.now() - 1000) },
        }),
      );
      expect((await invites(owner).expect(200)).body).toEqual([]);
    });

    it('does not revoke an invite of another space', async () => {
      const other = await registerUser(context.app, 'Feyd');
      const theirs = await createInvite(context.app, other);
      await revoke(owner, theirs.id).expect(404);
      await redeemInvite(context.app, guest, theirs.code).expect(200);
    });

    it('keeps a member who is not the owner away from the invites', async () => {
      const invite = await createInvite(context.app, owner);
      await joinSpace(context.app, owner, guest);
      const refusals = [
        await request(server())
          .post(`/spaces/${owner.spaceId}/invites`)
          .set('Authorization', bearer(guest))
          .expect(403),
        await invites(guest).expect(403),
        await revoke(guest, invite.id).expect(403),
      ];
      for (const refusal of refusals) {
        expect(refusal.body).toMatchObject({
          message: MEMBERSHIP_REFUSALS['not-owner'],
        });
      }
      expect((await invites(owner).expect(200)).body).toHaveLength(1);
    });
  });

  describe('redeem', () => {
    it('makes the user a member, who then reads and writes the space', async () => {
      const { code } = await createInvite(context.app, owner);
      const joined = await redeemInvite(
        context.app,
        guest,
        ` ${code.slice(0, 4).toLowerCase()}-${code.slice(4)} `,
      ).expect(200);
      const view = {
        id: owner.spaceId,
        name: 'Minhas finanças',
        role: 'MEMBER',
        members: [
          { userId: owner.id, name: 'Paul', role: 'OWNER', active: true },
          { userId: guest.id, name: 'Chani', role: 'MEMBER', active: true },
        ],
      };
      expect(joined.body).toEqual(view);

      const mine = await spacesOf(context.app, guest);
      expect(mine.map((space) => [space.id, space.role])).toEqual([
        [guest.spaceId, 'OWNER'],
        [owner.spaceId, 'MEMBER'],
      ]);
      expect(mine[1]).toEqual(view);
      expect((await sharedSpace(owner))?.members).toEqual(view.members);

      const categoryId = await firstCategoryId(context.app, owner);
      const id = randomUUID();
      const results = await pushChanges(
        context.app,
        guest,
        [putExpense(id, { categoryId, spentById: guest.id })],
        owner.spaceId,
      );
      expect(results).toMatchObject([{ id, status: 'applied' }]);
      const feed = await pullChanges(context.app, owner);
      expect(feed.expenses).toMatchObject([{ id, spentById: guest.id }]);
    });

    it('refuses a code already used', async () => {
      const { code } = await createInvite(context.app, owner);
      await redeemInvite(context.app, guest, code).expect(200);
      const late = await registerUser(context.app, 'Feyd');
      const refused = await redeemInvite(context.app, late, code).expect(410);
      expect(refused.body).toMatchObject({ message: REDEEM_REFUSALS.used });
      expect(await sharedSpace(late)).toBeUndefined();
    });

    it('refuses a revoked and an expired code', async () => {
      const revoked = await createInvite(context.app, owner);
      const expired = await createInvite(context.app, owner);
      await revoke(owner, revoked.id).expect(204);
      await withOwner((db) =>
        db.spaceInvite.update({
          where: { id: expired.id },
          data: { expiresAt: new Date(Date.now() - 1000) },
        }),
      );
      const first = await redeemInvite(context.app, guest, revoked.code);
      expect([first.status, first.body]).toMatchObject([
        410,
        { message: REDEEM_REFUSALS.revoked },
      ]);
      const second = await redeemInvite(context.app, guest, expired.code);
      expect([second.status, second.body]).toMatchObject([
        410,
        { message: REDEEM_REFUSALS.expired },
      ]);
      expect(await sharedSpace(guest)).toBeUndefined();
    });

    it.each(['22222222', 'K7MQ2XH0', 'short', ''])(
      'answers 404 for the unknown code "%s"',
      async (code) => {
        const refused = await redeemInvite(context.app, guest, code).expect(
          404,
        );
        expect(refused.body).toMatchObject({
          message: REDEEM_REFUSALS.unknown,
        });
      },
    );

    it.each([[42], [undefined], ['2'.repeat(33)]])(
      'answers 400 for the body %p',
      async (code) => {
        await redeemInvite(context.app, guest, code).expect(400);
      },
    );

    it('refuses who is already in the space and keeps the invite', async () => {
      await joinSpace(context.app, owner, guest);
      const { code } = await createInvite(context.app, owner);
      for (const member of [guest, owner]) {
        const refused = await redeemInvite(context.app, member, code).expect(
          409,
        );
        expect(refused.body).toMatchObject({
          message: REDEEM_REFUSALS.member,
        });
      }
      expect((await invites(owner).expect(200)).body).toHaveLength(1);
    });

    it('stops at the shared ceiling of active members, and opens again when one leaves', async () => {
      await fillUpTo(limits.maxActive);
      const { code } = await createInvite(context.app, owner);
      const refused = await redeemInvite(context.app, guest, code).expect(409);
      expect(refused.body).toMatchObject({ message: REDEEM_REFUSALS.full });
      expect(REDEEM_REFUSALS.full).toContain(String(limits.maxActive));

      const [, someone] = (await sharedSpace(owner))?.members ?? [];
      await endMembership(
        context.app,
        owner,
        owner.spaceId,
        someone.userId,
      ).expect(204);
      await redeemInvite(context.app, guest, code).expect(200);
      const members = (await sharedSpace(owner))?.members ?? [];
      expect(members.filter((member) => member.active)).toHaveLength(
        limits.maxActive,
      );
    });

    it('lets only one of two simultaneous redeems take the last place', async () => {
      await fillUpTo(limits.maxActive - 1);
      const rival = await registerUser(context.app, 'Feyd');
      const [one, other] = [
        await createInvite(context.app, owner),
        await createInvite(context.app, owner),
      ];
      const statuses = await Promise.all([
        redeemInvite(context.app, guest, one.code).then((res) => res.status),
        redeemInvite(context.app, rival, other.code).then((res) => res.status),
      ]);
      expect(statuses.sort()).toEqual([200, 409]);
    });

    it('lets only one of two simultaneous redeems use the same code', async () => {
      const rival = await registerUser(context.app, 'Feyd');
      const { code } = await createInvite(context.app, owner);
      const statuses = await Promise.all([
        redeemInvite(context.app, guest, code).then((res) => res.status),
        redeemInvite(context.app, rival, code).then((res) => res.status),
      ]);
      expect(statuses.sort()).toEqual([200, 410]);
    });
  });

  it('never lets a code in once its cancellation went through', async () => {
    const invite = await createInvite(context.app, owner);
    const cancelled = await withOwner(async (db) => {
      let redeeming: Promise<number> | undefined;
      await db.$transaction(async (tx) => {
        await tx.spaceInvite.update({
          where: { id: invite.id },
          data: { revokedAt: new Date() },
        });
        redeeming = redeemInvite(context.app, guest, invite.code).then(
          (res) => res.status,
        );
        await sleep(300);
      });
      return redeeming;
    });
    expect(cancelled).toBe(410);
    expect(await sharedSpace(guest)).toBeUndefined();
  });

  describe('leaving', () => {
    beforeEach(() => joinSpace(context.app, owner, guest));

    it('shuts the member out at once and keeps what they launched, under their name', async () => {
      const categoryId = await firstCategoryId(context.app, owner);
      const expense = randomUUID();
      await pushChanges(
        context.app,
        guest,
        [putExpense(expense, { categoryId, spentById: guest.id })],
        owner.spaceId,
      );

      await endMembership(context.app, guest, owner.spaceId, guest.id).expect(
        204,
      );

      expect(
        (await spacesOf(context.app, guest)).map((space) => space.id),
      ).toEqual([guest.spaceId]);
      const pull = await request(server())
        .get(`/spaces/${owner.spaceId}/changes`)
        .set('Authorization', bearer(guest))
        .expect(404);
      expect(pull.body).toMatchObject({ message: SPACE_NOT_FOUND });
      await request(server())
        .post(`/spaces/${owner.spaceId}/changes`)
        .set('Authorization', bearer(guest))
        .send({ operations: [putIncome(randomUUID())] })
        .expect(404);
      await endMembership(context.app, guest, owner.spaceId, guest.id).expect(
        404,
      );

      expect((await sharedSpace(owner))?.members).toEqual([
        { userId: owner.id, name: 'Paul', role: 'OWNER', active: true },
        { userId: guest.id, name: 'Chani', role: 'MEMBER', active: false },
      ]);
      const feed = await pullChanges(context.app, owner);
      expect(feed.expenses).toMatchObject([
        { id: expense, spentById: guest.id, deleted: false },
      ]);
      const edited = await pushChanges(context.app, owner, [
        putExpense(expense, { categoryId, spentById: guest.id, name: 'Feira' }),
      ]);
      expect(edited).toMatchObject([{ status: 'applied' }]);
    });

    it('lets the owner remove a member, and nobody else', async () => {
      const third = await registerUser(context.app, 'Stilgar');
      await joinSpace(context.app, owner, third);
      const refused = await endMembership(
        context.app,
        guest,
        owner.spaceId,
        third.id,
      ).expect(403);
      expect(refused.body).toMatchObject({
        message: MEMBERSHIP_REFUSALS['not-owner'],
      });
      await endMembership(context.app, guest, owner.spaceId, owner.id).expect(
        403,
      );

      await endMembership(context.app, owner, owner.spaceId, third.id).expect(
        204,
      );
      await pullChanges(context.app, guest, 0, owner.spaceId);
      await request(server())
        .get(`/spaces/${owner.spaceId}/changes`)
        .set('Authorization', bearer(third))
        .expect(404);
    });

    it.each([['not-a-uuid'], [randomUUID()]])(
      'answers 404 when the owner removes %s',
      async (userId) => {
        const refused = await endMembership(
          context.app,
          owner,
          owner.spaceId,
          userId,
        ).expect(404);
        expect(refused.body).toMatchObject({
          message: MEMBERSHIP_REFUSALS['member-not-found'],
        });
      },
    );

    it('does not let the last owner leave', async () => {
      const refused = await endMembership(
        context.app,
        owner,
        owner.spaceId,
        owner.id,
      ).expect(409);
      expect(refused.body).toMatchObject({
        message: MEMBERSHIP_REFUSALS['last-owner'],
      });
      await endMembership(context.app, guest, guest.spaceId, guest.id).expect(
        409,
      );
      await pullChanges(context.app, owner);
    });

    it('brings back by a new invite who left, as one member', async () => {
      await endMembership(context.app, guest, owner.spaceId, guest.id).expect(
        204,
      );
      await joinSpace(context.app, owner, guest);
      expect((await sharedSpace(guest))?.members).toEqual([
        { userId: owner.id, name: 'Paul', role: 'OWNER', active: true },
        { userId: guest.id, name: 'Chani', role: 'MEMBER', active: true },
      ]);
      await pullChanges(context.app, guest, 0, owner.spaceId);
    });
  });

  describe('handing the ownership over', () => {
    beforeEach(() => joinSpace(context.app, owner, guest));

    it('swaps the roles, and the former owner may then leave', async () => {
      const handed = await transferOwnership(
        context.app,
        owner,
        owner.spaceId,
        guest.id,
      ).expect(200);
      expect(handed.body).toEqual({
        id: owner.spaceId,
        name: 'Minhas finanças',
        role: 'MEMBER',
        members: [
          { userId: owner.id, name: 'Paul', role: 'MEMBER', active: true },
          { userId: guest.id, name: 'Chani', role: 'OWNER', active: true },
        ],
      });
      expect((await sharedSpace(guest))?.role).toBe('OWNER');

      await request(server())
        .post(`/spaces/${owner.spaceId}/invites`)
        .set('Authorization', bearer(owner))
        .expect(403);
      await createInvite(context.app, guest, owner.spaceId);
      await endMembership(context.app, owner, owner.spaceId, owner.id).expect(
        204,
      );
      const [fresh, ...others] = await spacesOf(context.app, owner);
      expect(fresh).toMatchObject({ name: 'Minhas finanças', role: 'OWNER' });
      expect(fresh.id).not.toBe(owner.spaceId);
      expect(others).toEqual([]);
    });

    it('cancels the invites the former owner had open', async () => {
      const { code } = await createInvite(context.app, owner);
      await transferOwnership(
        context.app,
        owner,
        owner.spaceId,
        guest.id,
      ).expect(200);

      expect((await invites(guest).expect(200)).body).toEqual([]);
      const third = await registerUser(context.app, 'Stilgar');
      await redeemInvite(context.app, third, code).expect(410);
    });

    it('refuses a member, oneself, who left and a malformed person', async () => {
      const third = await registerUser(context.app, 'Stilgar');
      await joinSpace(context.app, owner, third);
      await endMembership(context.app, third, owner.spaceId, third.id).expect(
        204,
      );
      const answers = [
        await transferOwnership(context.app, guest, owner.spaceId, guest.id),
        await transferOwnership(context.app, owner, owner.spaceId, owner.id),
        await transferOwnership(context.app, owner, owner.spaceId, third.id),
        await transferOwnership(context.app, owner, owner.spaceId, 'x'),
      ];
      expect(
        answers.map(({ status, body }) => [
          status,
          (body as { message: unknown }).message,
        ]),
      ).toEqual([
        [403, MEMBERSHIP_REFUSALS['not-owner']],
        [409, MEMBERSHIP_REFUSALS['already-owner']],
        [404, MEMBERSHIP_REFUSALS['member-not-found']],
        [400, ['Informe a pessoa.']],
      ]);
      expect((await sharedSpace(owner))?.role).toBe('OWNER');
    });
  });
});
