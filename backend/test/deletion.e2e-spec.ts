import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PASSWORD_REQUIRED } from '../src/credentials/dto';
import { WRONG_PASSWORD } from '../src/credentials/password-check.service';
import { REDEEM_REFUSALS } from '../src/spaces/domain/invite-code';
import { MEMBERSHIP_REFUSALS } from '../src/spaces/domain/membership';
import { FORMER_MEMBER, PERSONAL_SPACE } from '../src/spaces/spaces.service';
import { bearer, PASSWORD, registerUser, type TestUser } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';
import {
  putCategory,
  putPaymentMethod,
  putBudget,
  putContribution,
  putDeposit,
  putExpense,
  putGoal,
  putIncome,
  putObjective,
  putOpening,
} from './ledger-fixtures';
import { firstCategoryId, pullChanges, pushChanges } from './ledger-helper';
import { withOwner } from './owner-db';
import {
  createInvite,
  endMembership,
  joinSpace,
  redeemInvite,
  spacesOf,
} from './space-helper';

const WRONG = 'arrakis2027';

describe('deleting spaces and accounts', () => {
  let context: TestContext;
  let owner: TestUser;
  let guest: TestUser;
  const server = () => context.app.getHttpServer();

  const deleteSpace = (user: TestUser, spaceId: string, password?: string) =>
    request(server())
      .delete(`/spaces/${spaceId}`)
      .set('Authorization', bearer(user))
      .send({ password });
  const deleteAccount = (user: TestUser, password?: string) =>
    request(server())
      .delete('/auth/me')
      .set('Authorization', bearer(user))
      .send({ password });
  const login = (user: TestUser) =>
    request(server())
      .post('/auth/login')
      .send({ email: user.email, password: PASSWORD });
  const fill = async (user: TestUser, spentById: string | null = null) => {
    const goalId = randomUUID();
    const objectiveId = randomUUID();
    const categoryId = await firstCategoryId(context.app, user);
    const paidWithId = randomUUID();
    const results = await pushChanges(context.app, user, [
      putCategory(randomUUID()),
      putPaymentMethod(paidWithId, { ownerId: spentById }),
      putExpense(randomUUID(), { categoryId, spentById, paidWithId }),
      putIncome(randomUUID(), { memberId: spentById }),
      putGoal(goalId),
      putContribution(randomUUID(), { goalId }),
      putBudget(randomUUID(), { categoryId }),
      putObjective(objectiveId),
      putDeposit(randomUUID(), { objectiveId }),
      putOpening(randomUUID()),
    ]);
    expect(results.every(({ status }) => status === 'applied')).toBe(true);
  };
  const rowsLeft = (column: 'space_id' | 'user_id', id: string) =>
    withOwner(async (db) => {
      const tables = await db.$queryRaw<{ name: string }[]>`
        SELECT table_name AS name FROM information_schema.columns
        WHERE table_schema = 'public' AND column_name = ${column}`;
      const left: string[] = [];
      for (const { name } of tables) {
        const [{ count }] = await db.$queryRawUnsafe<{ count: bigint }[]>(
          `SELECT count(*) FROM "${name}" WHERE ${column} = $1::uuid`,
          id,
        );
        if (count > 0n) left.push(name);
      }
      return left;
    });

  beforeAll(async () => {
    context = await createTestApp();
  });
  afterAll(() => context.app.close());
  beforeEach(async () => {
    owner = await registerUser(context.app, 'Paul');
    guest = await registerUser(context.app, 'Chani');
  });

  describe('a space', () => {
    it('leaves no row behind and gives who lost the last one a new empty space', async () => {
      await joinSpace(context.app, owner, guest);
      await fill(owner, owner.id);
      await createInvite(context.app, owner);
      expect(await rowsLeft('space_id', owner.spaceId)).toHaveLength(13);

      await deleteSpace(owner, owner.spaceId, PASSWORD).expect(204);

      expect(await rowsLeft('space_id', owner.spaceId)).toEqual([]);
      const mine = await spacesOf(context.app, owner);
      expect(mine).toMatchObject([{ name: PERSONAL_SPACE, role: 'OWNER' }]);
      expect(mine[0].id).not.toBe(owner.spaceId);
      expect(await spacesOf(context.app, guest)).toMatchObject([
        { id: guest.spaceId },
      ]);
      await request(server())
        .get(`/spaces/${owner.spaceId}/changes`)
        .set('Authorization', bearer(guest))
        .expect(404);
    });

    it('creates nothing for who still has another space', async () => {
      await joinSpace(context.app, guest, owner);
      await deleteSpace(owner, owner.spaceId, PASSWORD).expect(204);
      expect(await spacesOf(context.app, owner)).toMatchObject([
        { id: guest.spaceId, role: 'MEMBER' },
      ]);
    });

    describe('for who had already deleted the own space', () => {
      const expectNewSpace = async (user: TestUser) => {
        const lists = await Promise.all(
          [1, 2, 3].map(() => spacesOf(context.app, user)),
        );
        for (const list of lists) {
          expect(list).toMatchObject([{ name: PERSONAL_SPACE, role: 'OWNER' }]);
          expect(list[0].id).toBe(lists[0][0].id);
        }
        await pushChanges(context.app, { ...user, spaceId: lists[0][0].id }, [
          putCategory(randomUUID()),
        ]);
      };
      beforeEach(async () => {
        await joinSpace(context.app, owner, guest);
        await deleteSpace(guest, guest.spaceId, PASSWORD).expect(204);
      });

      it.each(['owner', 'guest'] as const)(
        'opens another when the %s ends the membership',
        async (who) => {
          const actor = who === 'owner' ? owner : guest;
          await endMembership(
            context.app,
            actor,
            owner.spaceId,
            guest.id,
          ).expect(204);
          await expectNewSpace(guest);
        },
      );

      it('opens another when the shared space is deleted', async () => {
        await deleteSpace(owner, owner.spaceId, PASSWORD).expect(204);
        await expectNewSpace(guest);
      });
    });

    it('needs the password and the owner', async () => {
      await joinSpace(context.app, owner, guest);
      const answers = [
        await deleteSpace(owner, owner.spaceId),
        await deleteSpace(owner, owner.spaceId, WRONG),
        await deleteSpace(guest, owner.spaceId, PASSWORD),
      ];
      expect(
        answers.map(({ status, body }) => [
          status,
          [(body as { message: unknown }).message].flat()[0],
        ]),
      ).toEqual([
        [400, PASSWORD_REQUIRED],
        [403, WRONG_PASSWORD],
        [403, MEMBERSHIP_REFUSALS['not-owner']],
      ]);
      expect(await spacesOf(context.app, guest)).toHaveLength(2);
    });

    it('turns its invites into unknown codes', async () => {
      const { code } = await createInvite(context.app, owner);
      await deleteSpace(owner, owner.spaceId, PASSWORD).expect(204);
      const refused = await redeemInvite(context.app, guest, code).expect(404);
      expect(refused.body).toMatchObject({ message: REDEEM_REFUSALS.unknown });
    });

    it('answers an invite redeemed while the space goes away', async () => {
      const { code } = await createInvite(context.app, owner);
      const [deleted, redeemed] = await Promise.all([
        deleteSpace(owner, owner.spaceId, PASSWORD).then((res) => res.status),
        redeemInvite(context.app, guest, code).then((res) => res.status),
      ]);
      expect(deleted).toBe(204);
      expect([200, 404]).toContain(redeemed);
      expect(await rowsLeft('space_id', owner.spaceId)).toEqual([]);
    });
  });

  describe('an account', () => {
    it('leaves no row of a person who was alone, and frees the e-mail', async () => {
      await fill(owner, owner.id);
      await deleteAccount(owner, PASSWORD).expect(204);

      expect(await rowsLeft('user_id', owner.id)).toEqual([]);
      expect(await rowsLeft('space_id', owner.spaceId)).toEqual([]);
      await withOwner(async (db) =>
        expect(await db.user.count({ where: { id: owner.id } })).toBe(0),
      );
      await request(server())
        .get('/auth/me')
        .set('Authorization', bearer(owner))
        .expect(401);
      await request(server())
        .post('/auth/refresh')
        .send({ refreshToken: owner.refreshToken })
        .expect(401);
      await login(owner).expect(401);
      await request(server())
        .post('/auth/register')
        .send({ name: 'Paul', email: owner.email, password: PASSWORD })
        .expect(201);
    });

    it('hands a shared space to who joined first and keeps its entries', async () => {
      const later = await registerUser(context.app, 'Stilgar');
      await joinSpace(context.app, owner, guest);
      await joinSpace(context.app, owner, later);
      await fill(owner, owner.id);
      const before = await pullChanges(context.app, guest, 0, owner.spaceId);

      await deleteAccount(owner, PASSWORD).expect(204);

      const shared = (await spacesOf(context.app, guest)).find(
        ({ id }) => id === owner.spaceId,
      );
      expect(shared).toMatchObject({
        role: 'OWNER',
        members: [
          { userId: owner.id, name: FORMER_MEMBER, active: false },
          { userId: guest.id, name: 'Chani', role: 'OWNER', active: true },
          { userId: later.id, name: 'Stilgar', role: 'MEMBER', active: true },
        ],
      });
      const after = await pullChanges(context.app, guest, 0, owner.spaceId);
      expect(after.expenses).toEqual(before.expenses);
      expect(after.expenses).toMatchObject([{ spentById: owner.id }]);
      expect(after.incomes).toMatchObject([{ memberId: owner.id }]);
    });

    it('only leaves the space someone else owns', async () => {
      await joinSpace(context.app, owner, guest);
      await deleteAccount(guest, PASSWORD).expect(204);
      const [space] = await spacesOf(context.app, owner);
      expect(space).toMatchObject({
        role: 'OWNER',
        members: [
          { userId: owner.id, active: true },
          { userId: guest.id, name: FORMER_MEMBER, active: false },
        ],
      });
      expect(await rowsLeft('space_id', guest.spaceId)).toEqual([]);
    });

    it('deletes the space where only who already left would remain', async () => {
      await joinSpace(context.app, owner, guest);
      await endMembership(context.app, guest, owner.spaceId, guest.id).expect(
        204,
      );
      await deleteAccount(owner, PASSWORD).expect(204);
      expect(await rowsLeft('space_id', owner.spaceId)).toEqual([]);
    });

    it('never leaves a membership behind a redeem at the same time', async () => {
      const { code } = await createInvite(context.app, owner);
      const [closed] = await Promise.all([
        deleteAccount(guest, PASSWORD).then((res) => res.status),
        redeemInvite(context.app, guest, code).then((res) => res.status),
      ]);
      expect(closed).toBe(204);
      const [space] = await spacesOf(context.app, owner);
      expect(
        space.members.filter(({ active }) => active).map((m) => m.userId),
      ).toEqual([owner.id]);
    });

    it('needs the password', async () => {
      await deleteAccount(owner).expect(400);
      const refused = await deleteAccount(owner, WRONG).expect(403);
      expect(refused.body).toMatchObject({ message: WRONG_PASSWORD });
      await login(owner).expect(200);
    });
  });
});
