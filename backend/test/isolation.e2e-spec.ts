import { randomUUID } from 'node:crypto';
import { RequestMethod } from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { MetadataScanner, ModulesContainer, Reflector } from '@nestjs/core';
import request from 'supertest';
import { IS_PUBLIC } from '../src/auth/current-user';
import {
  CATEGORY_NOT_FOUND,
  GOAL_NOT_FOUND,
  ID_TAKEN,
  NOT_A_MEMBER,
  PAYMENT_METHOD_NOT_FOUND,
  OBJECTIVE_NOT_FOUND,
} from '../src/ledger/changes.service';
import { Db } from '../src/prisma/db';
import { SpaceMemberGuard } from '../src/spaces/space-member.guard';
import { bearer, registerUser, type TestUser } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';
import {
  incomeFields,
  putCategory,
  putBudget,
  putContribution,
  putDeposit,
  putExpense,
  putGoal,
  putIncome,
  putObjective,
  putOpening,
  putPaymentMethod,
  remove,
} from './ledger-fixtures';
import { firstCategoryId, pullChanges, pushChanges } from './ledger-helper';
import { withOwner } from './owner-db';
import { createInvite, joinSpace, spacesOf } from './space-helper';

type Access = 'public' | 'user' | 'space';

const ROUTES: Record<string, Access> = {
  'GET /health': 'public',
  'GET /version': 'public',
  'POST /auth/register': 'public',
  'POST /auth/login': 'public',
  'POST /auth/refresh': 'public',
  'POST /auth/logout': 'public',
  'POST /auth/email/confirm': 'public',
  'POST /auth/email/resend': 'public',
  'POST /auth/password/forgot': 'public',
  'POST /auth/password/reset': 'public',
  'GET /auth/me': 'user',
  'DELETE /auth/me': 'user',
  'GET /subscription': 'user',
  'POST /subscription/checkout': 'user',
  'DELETE /subscription': 'user',
  'POST /subscription/webhooks/asaas': 'public',
  'GET /spaces': 'user',
  'PUT /spaces/:spaceId/assistant/consent': 'space',
  'DELETE /spaces/:spaceId/assistant/consent': 'space',
  'GET /spaces/:spaceId/assistant': 'space',
  'POST /spaces/:spaceId/assistant/messages': 'space',
  'GET /spaces/:spaceId/changes': 'space',
  'POST /spaces/:spaceId/changes': 'space',
  'POST /spaces/:spaceId/invites': 'space',
  'GET /spaces/:spaceId/invites': 'space',
  'DELETE /spaces/:spaceId/invites/:inviteId': 'space',
  'POST /invites/redeem': 'user',
  'DELETE /spaces/:spaceId/members/:userId': 'space',
  'PUT /spaces/:spaceId/owner': 'space',
  'DELETE /spaces/:spaceId': 'space',
};

type Verb = 'get' | 'post' | 'put' | 'delete';

const SPACE_TABLES = [
  'categories',
  'payment_methods',
  'expenses',
  'incomes',
  'goals',
  'goal_contributions',
  'budgets',
  'objectives',
  'objective_deposits',
  'opening_balances',
  'applied_operations',
  'space_invites',
];

function declaredRoutes(context: TestContext): Map<string, Access> {
  const reflector = context.app.get(Reflector);
  const scanner = new MetadataScanner();
  const routes = new Map<string, Access>();
  const controllers = [...context.app.get(ModulesContainer).values()].flatMap(
    (module) => [...module.controllers.values()],
  );

  for (const { metatype } of controllers) {
    if (typeof metatype !== 'function') continue;
    const prototype = metatype.prototype as Record<string, () => unknown>;
    const base = reflector.get<string>(PATH_METADATA, metatype);
    const guardsOf = (target: Parameters<Reflector['get']>[1]): unknown[] =>
      reflector.get<unknown[] | undefined>(GUARDS_METADATA, target) ?? [];

    for (const name of scanner.getAllMethodNames(prototype)) {
      const handler = prototype[name];
      const method = reflector.get<RequestMethod | undefined>(
        METHOD_METADATA,
        handler,
      );
      if (method === undefined) continue;
      const path = reflector.get<string>(PATH_METADATA, handler);
      const route = `/${base}/${path}`.replace(/\/+/g, '/').replace(/\/$/, '');
      const isPublic = reflector.getAllAndOverride<boolean | undefined>(
        IS_PUBLIC,
        [handler, metatype],
      );
      const guards = [...guardsOf(metatype), ...guardsOf(handler)];
      const access: Access = isPublic
        ? 'public'
        : guards.includes(SpaceMemberGuard)
          ? 'space'
          : 'user';
      routes.set(`${RequestMethod[method]} ${route}`, access);
    }
  }
  return routes;
}

describe('isolation between spaces', () => {
  let context: TestContext;
  let owner: TestUser;
  let stranger: TestUser;
  const server = () => context.app.getHttpServer();

  beforeAll(async () => {
    context = await createTestApp();
    owner = await registerUser(context.app, 'Paul');
    stranger = await registerUser(context.app, 'Feyd');
  });
  afterAll(() => context.app.close());

  it('has an access rule declared for every route', () => {
    expect(Object.fromEntries(declaredRoutes(context))).toEqual(ROUTES);
  });

  it('guards every route that names a space', () => {
    for (const [route, access] of declaredRoutes(context)) {
      expect([route, access]).toEqual([
        route,
        route.includes(':spaceId') ? 'space' : access,
      ]);
    }
  });

  it.each(Object.entries(ROUTES).filter(([, access]) => access === 'space'))(
    '%s answers 404 to a user of another space',
    async (route) => {
      const [method, path] = route.split(' ');
      const send = (spaceId: string) =>
        request(server())
          [method.toLowerCase() as Verb](path.replace(':spaceId', spaceId))
          .set('Authorization', bearer(stranger))
          .send({ operations: [] });
      await send(owner.spaceId).expect(404);
      await send(randomUUID()).expect(404);
      await send('not-a-uuid').expect(404);
    },
  );

  it.each(Object.entries(ROUTES).filter(([, access]) => access !== 'public'))(
    '%s answers 401 without a session',
    async (route) => {
      const [method, path] = route.split(' ');
      await request(server())
        [method.toLowerCase() as Verb](path.replace(':spaceId', owner.spaceId))
        .expect(401);
    },
  );

  it('lists only the spaces the user is in', async () => {
    const spaces = await request(server())
      .get('/spaces')
      .set('Authorization', bearer(stranger))
      .expect(200);
    expect((spaces.body as { id: string }[]).map((space) => space.id)).toEqual([
      stranger.spaceId,
    ]);
  });

  describe('writing from another space', () => {
    let ownerCategory: string;
    let ownerMethod: string;
    let strangerCategory: string;
    let ownerExpense: string;
    let ownerIncome: string;
    let ownerGoal: string;
    let ownerContribution: string;
    let ownerBudget: string;
    let ownerObjective: string;
    let ownerDeposit: string;
    let ownerOpening: string;

    const pushAsStranger = (operations: unknown[]) =>
      pushChanges(context.app, stranger, operations);
    const ownerRows = async () => {
      const feed = await pullChanges(context.app, owner);
      return [
        ...feed.expenses,
        ...feed.incomes,
        ...feed.goals,
        ...feed.objectives,
      ].map(({ id, name, deleted }) => ({ id, name, deleted }));
    };
    const intact = [
      { id: expect.any(String) as string, name: 'Aluguel', deleted: false },
      { id: expect.any(String) as string, name: 'Salário', deleted: false },
      { id: expect.any(String) as string, name: 'Reserva', deleted: false },
      { id: expect.any(String) as string, name: 'Viagem', deleted: false },
    ];

    beforeAll(async () => {
      ownerCategory = await firstCategoryId(context.app, owner);
      ownerMethod = randomUUID();
      strangerCategory = await firstCategoryId(context.app, stranger);
      ownerExpense = randomUUID();
      ownerIncome = randomUUID();
      ownerGoal = randomUUID();
      ownerContribution = randomUUID();
      ownerBudget = randomUUID();
      ownerObjective = randomUUID();
      ownerDeposit = randomUUID();
      ownerOpening = randomUUID();
      await createInvite(context.app, owner);
      await pushChanges(context.app, owner, [
        putPaymentMethod(ownerMethod),
        putExpense(ownerExpense, {
          categoryId: ownerCategory,
          paidWithId: ownerMethod,
        }),
        putIncome(ownerIncome),
        putGoal(ownerGoal),
        putContribution(ownerContribution, { goalId: ownerGoal }),
        putBudget(ownerBudget, { categoryId: ownerCategory }),
        putObjective(ownerObjective, { featured: true }),
        putDeposit(ownerDeposit, { objectiveId: ownerObjective }),
        putOpening(ownerOpening),
      ]);
    });
    afterEach(async () => {
      expect(await ownerRows()).toEqual(intact);
    });

    it('refuses a payment method of another space, and to touch one', async () => {
      const results = await pushAsStranger([
        putExpense(randomUUID(), {
          categoryId: strangerCategory,
          paidWithId: ownerMethod,
        }),
        putPaymentMethod(ownerMethod, { name: 'Minha' }),
        putPaymentMethod(randomUUID(), { ownerId: owner.id }),
      ]);
      expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
        PAYMENT_METHOD_NOT_FOUND,
        ID_TAKEN,
        NOT_A_MEMBER,
      ]);
      const feed = await pullChanges(context.app, owner);
      expect(
        feed.paymentMethods.find((method) => method.id === ownerMethod)?.name,
      ).not.toBe('Minha');
    });

    it('refuses a category of another space', async () => {
      const results = await pushAsStranger([
        putExpense(randomUUID(), { categoryId: ownerCategory }),
      ]);
      expect(results).toMatchObject([
        { status: 'rejected', reason: CATEGORY_NOT_FOUND },
      ]);
    });

    it('refuses a limit for a category of another space, and to touch one', async () => {
      const results = await pushAsStranger([
        putBudget(randomUUID(), { categoryId: ownerCategory }),
        putBudget(ownerBudget, {
          categoryId: strangerCategory,
          fixedCents: 1,
        }),
        remove('budget.delete', ownerBudget),
      ]);
      expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
        CATEGORY_NOT_FOUND,
        ID_TAKEN,
        'applied',
      ]);
      expect((await pullChanges(context.app, owner)).budgets).toMatchObject([
        { id: ownerBudget, categoryId: ownerCategory, deleted: false },
      ]);
    });

    it('refuses an amount for a goal of another space', async () => {
      const results = await pushAsStranger([
        putContribution(randomUUID(), { goalId: ownerGoal }),
      ]);
      expect(results).toMatchObject([
        { status: 'rejected', reason: GOAL_NOT_FOUND },
      ]);
    });

    it('refuses to overwrite a goal, an amount or a category of another space', async () => {
      const mine = randomUUID();
      const results = await pushAsStranger([
        putGoal(mine),
        putGoal(ownerGoal, { name: 'Minha' }),
        putContribution(ownerContribution, { goalId: mine }),
        putCategory(ownerCategory, { name: 'Minha' }),
        remove('goal.delete', ownerGoal),
        remove('contribution.delete', ownerContribution),
      ]);
      expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
        'applied',
        ID_TAKEN,
        ID_TAKEN,
        ID_TAKEN,
        'applied',
        'applied',
      ]);
      const feed = await pullChanges(context.app, owner);
      expect(feed.contributions).toMatchObject([
        { id: ownerContribution, goalId: ownerGoal, deleted: false },
      ]);
      expect(
        feed.categories.find((category) => category.id === ownerCategory)?.name,
      ).not.toBe('Minha');
    });

    it('refuses a deposit for an objective of another space', async () => {
      const results = await pushAsStranger([
        putDeposit(randomUUID(), { objectiveId: ownerObjective }),
      ]);
      expect(results).toMatchObject([
        { status: 'rejected', reason: OBJECTIVE_NOT_FOUND },
      ]);
    });

    it('refuses to overwrite an objective, a deposit or an opening balance of another space', async () => {
      const mine = randomUUID();
      const results = await pushAsStranger([
        putObjective(mine, { featured: true }),
        putObjective(ownerObjective, { name: 'Minha' }),
        putDeposit(ownerDeposit, { objectiveId: mine }),
        putOpening(randomUUID()),
        putOpening(ownerOpening, { amountCents: 1 }),
        remove('objective.delete', ownerObjective),
        remove('deposit.delete', ownerDeposit),
        remove('opening.delete', ownerOpening),
      ]);
      expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
        'applied',
        ID_TAKEN,
        ID_TAKEN,
        'applied',
        ID_TAKEN,
        'applied',
        'applied',
        'applied',
      ]);
      const feed = await pullChanges(context.app, owner);
      expect(feed.objectives).toMatchObject([
        { id: ownerObjective, name: 'Viagem', featured: true, deleted: false },
      ]);
      expect(feed.deposits).toMatchObject([
        { id: ownerDeposit, objectiveId: ownerObjective, deleted: false },
      ]);
      expect(feed.openingBalances).toEqual([
        {
          id: ownerOpening,
          month: '2026-12',
          amountCents: 150000,
          deleted: false,
        },
      ]);
    });

    it('refuses a spender and an income owner of another space', async () => {
      const results = await pushAsStranger([
        putExpense(randomUUID(), {
          categoryId: strangerCategory,
          spentById: owner.id,
        }),
        putIncome(randomUUID(), { memberId: owner.id }),
      ]);
      expect(results).toMatchObject([
        { status: 'rejected', reason: NOT_A_MEMBER },
        { status: 'rejected', reason: NOT_A_MEMBER },
      ]);
    });

    it('ignores a space named in the payload', async () => {
      const id = randomUUID();
      const results = await pushAsStranger([
        {
          ...putIncome(id),
          spaceId: owner.spaceId,
          data: { ...incomeFields(), spaceId: owner.spaceId },
        },
      ]);
      expect(results).toMatchObject([{ id, status: 'applied' }]);
      const mine = await pullChanges(context.app, stranger);
      expect(mine.incomes.map((income) => income.id)).toContain(id);
    });

    it('refuses to overwrite a row of another space by its id', async () => {
      const results = await pushAsStranger([
        putExpense(ownerExpense, { categoryId: strangerCategory, name: 'Meu' }),
        putIncome(ownerIncome, { name: 'Minha' }),
      ]);
      expect(results).toMatchObject([
        { status: 'rejected', reason: ID_TAKEN },
        { status: 'rejected', reason: ID_TAKEN },
      ]);
    });

    it('does not delete a row of another space by its id', async () => {
      const results = await pushAsStranger([
        remove('expense.delete', ownerExpense),
        remove('income.delete', ownerIncome),
      ]);
      expect(results.map((result) => result.status)).toEqual([
        'applied',
        'applied',
      ]);
    });

    it('hides the rows of another space from a signed-in user at the database', async () => {
      const db = context.app.get(Db);
      const seen = await db.asUser(stranger.id, async (tx) => ({
        spaces: await tx.space.count({ where: { id: owner.spaceId } }),
        members: await tx.spaceMember.count({
          where: { spaceId: owner.spaceId },
        }),
        categories: await tx.category.count({
          where: { spaceId: owner.spaceId },
        }),
        paymentMethods: await tx.paymentMethod.count({
          where: { spaceId: owner.spaceId },
        }),
        expenses: await tx.expense.count({ where: { id: ownerExpense } }),
        incomes: await tx.income.count({ where: { id: ownerIncome } }),
        goals: await tx.goal.count({ where: { id: ownerGoal } }),
        contributions: await tx.goalContribution.count({
          where: { id: ownerContribution },
        }),
        budgets: await tx.budget.count({ where: { id: ownerBudget } }),
        objectives: await tx.objective.count({
          where: { id: ownerObjective },
        }),
        deposits: await tx.objectiveDeposit.count({
          where: { id: ownerDeposit },
        }),
        openings: await tx.openingBalance.count({
          where: { id: ownerOpening },
        }),
        operations: await tx.appliedOperation.count({
          where: { spaceId: owner.spaceId },
        }),
        invites: await tx.spaceInvite.count({
          where: { spaceId: owner.spaceId },
        }),
        deleted: (await tx.expense.deleteMany({ where: { id: ownerExpense } }))
          .count,
        renamed: (
          await tx.income.updateMany({
            where: { id: ownerIncome },
            data: { name: 'Minha' },
          })
        ).count,
      }));
      expect(seen).toEqual({
        spaces: 0,
        members: 0,
        categories: 0,
        paymentMethods: 0,
        expenses: 0,
        incomes: 0,
        goals: 0,
        contributions: 0,
        budgets: 0,
        objectives: 0,
        deposits: 0,
        openings: 0,
        operations: 0,
        invites: 0,
        deleted: 0,
        renamed: 0,
      });
      await expect(
        db.asUser(stranger.id, (tx) =>
          tx.income.create({
            data: {
              id: randomUUID(),
              spaceId: owner.spaceId,
              name: 'Intruso',
              month: new Date('2026-12-01'),
              amountCents: 1,
              changeSeq: 1,
            },
          }),
        ),
      ).rejects.toThrow();
    });

    it('hides the invites from a member who is not the owner, and refuses one written directly', async () => {
      const member = await registerUser(context.app, 'Chani');
      await joinSpace(context.app, owner, member);
      const db = context.app.get(Db);
      const seen = await db.asUser(member.id, (tx) =>
        tx.spaceInvite.count({ where: { spaceId: owner.spaceId } }),
      );
      expect(seen).toBe(0);
      for (const user of [member, stranger]) {
        await expect(
          db.asUser(user.id, (tx) =>
            tx.spaceInvite.create({
              data: {
                id: randomUUID(),
                spaceId: owner.spaceId,
                codeHash: randomUUID(),
                expiresAt: new Date(Date.now() + 60_000),
              },
            }),
          ),
        ).rejects.toThrow();
      }
    });

    it('refuses a membership changed around the service', async () => {
      const member = await registerUser(context.app, 'Chani');
      await joinSpace(context.app, owner, member);
      const db = context.app.get(Db);
      const membership = { spaceId: owner.spaceId, userId: member.id };

      const promoted = await db.asUser(member.id, (tx) =>
        tx.spaceMember.updateMany({
          where: membership,
          data: { role: 'OWNER' },
        }),
      );
      expect(promoted.count).toBe(0);
      await expect(
        db.asUser(stranger.id, (tx) =>
          tx.spaceMember.create({
            data: { ...membership, userId: stranger.id, role: 'MEMBER' },
          }),
        ),
      ).rejects.toThrow();
      await expect(
        db.asUser(
          member.id,
          (tx) =>
            tx.$executeRaw`SELECT app_end_membership(${owner.spaceId}::uuid, ${owner.id}::uuid)`,
        ),
      ).rejects.toThrow();
      await expect(
        db.asUser(
          member.id,
          (tx) =>
            tx.$executeRaw`SELECT app_transfer_ownership(${owner.spaceId}::uuid, ${member.id}::uuid)`,
        ),
      ).rejects.toThrow();
      await expect(
        db.asUser(
          stranger.id,
          (tx) =>
            tx.$executeRaw`SELECT app_transfer_ownership(${owner.spaceId}::uuid, ${stranger.id}::uuid)`,
        ),
      ).rejects.toThrow();
      await expect(
        context.prisma
          .$executeRaw`SELECT app_end_membership(${owner.spaceId}::uuid, ${member.id}::uuid)`,
      ).rejects.toThrow();
      await expect(
        context.prisma.$queryRaw`SELECT * FROM app_redeem_invite('x', 10)`,
      ).rejects.toThrow();

      const members = (await spacesOf(context.app, owner))[0].members;
      expect(
        members
          .filter(({ userId }) => [owner.id, member.id].includes(userId))
          .map(({ role, active }) => [role, active]),
      ).toEqual([
        ['OWNER', true],
        ['MEMBER', true],
      ]);
      expect(members.map(({ userId }) => userId)).not.toContain(stranger.id);
    });

    it('shuts out a member from the moment they leave', async () => {
      const leaver = await registerUser(context.app, 'Duncan');
      const membership = {
        spaceId_userId: { spaceId: owner.spaceId, userId: leaver.id },
      };
      await withOwner((db) =>
        db.spaceMember.create({
          data: { ...membership.spaceId_userId, role: 'MEMBER' },
        }),
      );
      const reach = () =>
        request(server())
          .get(`/spaces/${owner.spaceId}/changes`)
          .set('Authorization', bearer(leaver));
      await reach().expect(200);

      await withOwner((db) =>
        db.spaceMember.update({
          where: membership,
          data: { leftAt: new Date() },
        }),
      );
      await reach().expect(404);
      await request(server())
        .post(`/spaces/${owner.spaceId}/changes`)
        .set('Authorization', bearer(leaver))
        .send({ operations: [putIncome(randomUUID())] })
        .expect(404);
      const visible = await context.app
        .get(Db)
        .asUser(leaver.id, (tx) =>
          tx.expense.count({ where: { spaceId: owner.spaceId } }),
        );
      expect(visible).toBe(0);
    });
  });

  it('shows no space row to the API role outside a request', async () => {
    for (const table of ['spaces', 'space_members', ...SPACE_TABLES]) {
      const rows = await context.prisma.$queryRawUnsafe<unknown[]>(
        `SELECT 1 FROM "${table}"`,
      );
      expect([table, rows.length]).toEqual([table, 0]);
    }
  });

  it('refuses a direct write by the API role outside a request', async () => {
    await expect(
      context.prisma.income.create({
        data: {
          id: randomUUID(),
          spaceId: owner.spaceId,
          name: 'Intruso',
          month: new Date('2026-12-01'),
          amountCents: 1,
          changeSeq: 1,
        },
      }),
    ).rejects.toThrow();
    await expect(
      context.prisma
        .$queryRaw`SELECT app_next_change_seq(${owner.spaceId}::uuid)`,
    ).rejects.toThrow();
  });

  it('has a row level security policy on every table that carries a space', async () => {
    const unprotected = await context.prisma.$queryRaw<
      { table_name: string }[]
    >`
      SELECT c.table_name
      FROM information_schema.columns c
      JOIN pg_class t ON t.relname = c.table_name AND t.relnamespace = 'public'::regnamespace
      WHERE c.table_schema = 'public' AND c.column_name = 'space_id'
        AND (NOT t.relrowsecurity OR NOT EXISTS (
          SELECT 1 FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.table_name
        ))`;
    expect(unprotected).toEqual([]);
  });
});
