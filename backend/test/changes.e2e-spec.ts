import { randomUUID } from 'node:crypto';
import request from 'supertest';
import limits from '../../shared/ledger.json';
import objectiveCases from '../../shared/objectives.json';
import {
  BUDGET_OVERLAP,
  CATEGORY_LAST_ACTIVE,
  CATEGORY_NAME_TAKEN,
  CATEGORY_NOT_FOUND,
  NOT_A_MEMBER,
  PAYMENT_METHOD_NAME_TAKEN,
  PAYMENT_METHOD_NOT_FOUND,
  SHARE_OVER,
  CONTRIBUTION_OUTSIDE_GOAL,
  GOAL_NOT_FOUND,
  ID_TAKEN,
  NOT_APPLIED,
  OBJECTIVE_NOT_FOUND,
} from '../src/ledger/changes.service';
import type { ChangeOperation } from '../src/ledger/domain/operations';
import { bearer, registerUser, type TestUser } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';
import {
  categoryFields,
  objectiveFields,
  putBudget,
  putCategory,
  putPaymentMethod,
  putContribution,
  putDeposit,
  putExpense,
  putGoal,
  putIncome,
  putObjective,
  putOpening,
  remove,
} from './ledger-fixtures';
import { firstCategoryId, pullChanges, pushChanges } from './ledger-helper';
import { withOwner } from './owner-db';

describe('changes', () => {
  let context: TestContext;
  let user: TestUser;
  let categoryId: string;
  const server = () => context.app.getHttpServer();

  const pull = (since = 0) => pullChanges(context.app, user, since);
  const push = (operations: unknown[]) =>
    pushChanges(context.app, user, operations);
  const expense = (id: string, over: Parameters<typeof putExpense>[1] = {}) =>
    putExpense(id, { categoryId, ...over });

  beforeAll(async () => {
    context = await createTestApp();
  });
  afterAll(() => context.app.close());
  beforeEach(async () => {
    user = await registerUser(context.app);
    categoryId = await firstCategoryId(context.app, user);
  });

  it('starts a space with the default categories', async () => {
    const feed = await pull();
    expect(feed.categories.map((category) => category.name)).toContain(
      'Outros',
    );
    expect(feed.categories).toHaveLength(10);
    expect(feed.categories.every((category) => !category.deleted)).toBe(true);
    expect(feed.expenses).toEqual([]);
  });

  it('starts a space with no payment method', async () => {
    expect((await pull()).paymentMethods).toEqual([]);
  });

  it('keeps what an expense was paid with, and whose the payment method is', async () => {
    const card = randomUUID();
    const spent = randomUUID();
    const results = await push([
      putPaymentMethod(card, { ownerId: user.id, closingDay: 20 }),
      putPaymentMethod(randomUUID(), { name: ' nubank ' }),
      putPaymentMethod(randomUUID(), { name: 'Outro', ownerId: randomUUID() }),
      expense(spent, { paidWithId: card, afterClosing: true }),
      expense(randomUUID(), { paidWithId: randomUUID() }),
      putPaymentMethod(card, {
        ownerId: user.id,
        closingDay: 20,
        archived: true,
      }),
      putPaymentMethod(randomUUID()),
      expense(randomUUID(), { paidWithId: card }),
    ]);
    expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
      'applied',
      PAYMENT_METHOD_NAME_TAKEN,
      NOT_A_MEMBER,
      'applied',
      PAYMENT_METHOD_NOT_FOUND,
      'applied',
      'applied',
      'applied',
    ]);
    const feed = await pull();
    expect(feed.paymentMethods.find(({ id }) => id === card)).toMatchObject({
      name: 'Nubank',
      ownerId: user.id,
      closingDay: 20,
      position: 0,
      archived: true,
    });
    expect(feed.paymentMethods.at(-1)?.position).toBe(1);
    expect(feed.expenses.find(({ id }) => id === spent)).toMatchObject({
      paidWithId: card,
      afterClosing: true,
    });
  });

  it('marks a deleted category in the feed', async () => {
    await withOwner((owner) =>
      owner.category.update({
        where: { id: categoryId },
        data: { deletedAt: new Date() },
      }),
    );
    const deleted = (await pull()).categories.filter(
      (category) => category.deleted,
    );
    expect(deleted.map((category) => category.id)).toEqual([categoryId]);
  });

  it('applies a put, returns it in the feed and moves the cursor', async () => {
    const before = await pull();
    const id = randomUUID();
    const operation = expense(id);
    expect(await push([operation])).toEqual([
      { opId: operation.opId, id, status: 'applied' },
    ]);

    const after = await pull(before.cursor);
    expect(after.cursor).toBeGreaterThan(before.cursor);
    expect(after.categories).toEqual([]);
    expect(after.expenses).toMatchObject([
      {
        id,
        name: 'Aluguel',
        startMonth: '2026-12',
        totalCents: 217000,
        deleted: false,
      },
    ]);
    expect((await pull(after.cursor)).expenses).toEqual([]);
  });

  it('lets a later put edit the row without duplicating it', async () => {
    const id = randomUUID();
    await push([expense(id)]);
    await push([expense(id, { totalCents: 5 })]);
    expect((await pull()).expenses).toMatchObject([{ id, totalCents: 5 }]);
  });

  it('ignores an operation it has already applied', async () => {
    const id = randomUUID();
    const fromFirstDevice = expense(id, { totalCents: 100 });
    await push([fromFirstDevice]);
    await push([expense(id, { totalCents: 200 })]);
    const { cursor } = await pull();

    expect(await push([fromFirstDevice])).toEqual([
      { opId: fromFirstDevice.opId, id, status: 'applied' },
    ]);
    const feed = await pull();
    expect(feed.expenses).toMatchObject([{ id, totalCents: 200 }]);
    expect(feed.cursor).toBe(cursor);
  });

  it.each([
    ['expense', 'expense.delete', 'expenses'],
    ['income', 'income.delete', 'incomes'],
  ] as const)(
    'keeps a tombstone for a deleted %s, even after a later put',
    async (kind, deletion, collection) => {
      const id = randomUUID();
      const put = () => (kind === 'expense' ? expense(id) : putIncome(id));
      await push([put()]);
      const { cursor } = await pull();
      await push([remove(deletion, id)]);
      expect((await pull(cursor))[collection]).toMatchObject([
        { id, deleted: true },
      ]);

      const afterDelete = await pull();
      const [result] = await push([put()]);
      expect(result.status).toBe('applied');
      const feed = await pull();
      expect(feed[collection]).toMatchObject([{ id, deleted: true }]);
      expect(feed.cursor).toBe(afterDelete.cursor);
    },
  );

  it('rejects one operation with its reason and still applies the others', async () => {
    const good = randomUUID();
    const results = await push([
      expense(randomUUID(), { totalCents: 0 }),
      expense(randomUUID(), { categoryId: randomUUID() }),
      expense(randomUUID(), { spentById: randomUUID() }),
      expense(randomUUID(), { name: 'Alu\u0000guel' }),
      expense(randomUUID(), { startMonth: '0000-01' }),
      putIncome(good, { memberId: user.id }),
    ]);
    expect(results.map((result) => result.status)).toEqual([
      'rejected',
      'rejected',
      'rejected',
      'rejected',
      'rejected',
      'applied',
    ]);
    expect(results[1].reason).toBe(CATEGORY_NOT_FOUND);
    const feed = await pull();
    expect(feed.expenses).toEqual([]);
    expect(feed.incomes).toMatchObject([{ id: good, deleted: false }]);
  });

  it('rejects only the operation the database refuses', async () => {
    const constraint = `refuses_${randomUUID().replaceAll('-', '')}`;
    const [before, after] = [randomUUID(), randomUUID()];
    await withOwner((owner) =>
      owner.$executeRawUnsafe(
        `ALTER TABLE incomes ADD CONSTRAINT ${constraint} CHECK (name <> 'Recusada') NOT VALID`,
      ),
    );
    try {
      const refused = putIncome(randomUUID(), { name: 'Recusada' });
      const results = await push([putIncome(before), refused, expense(after)]);
      expect(results).toMatchObject([
        { id: before, status: 'applied' },
        { opId: refused.opId, status: 'rejected', reason: NOT_APPLIED },
        { id: after, status: 'applied' },
      ]);
    } finally {
      await withOwner((owner) =>
        owner.$executeRawUnsafe(
          `ALTER TABLE incomes DROP CONSTRAINT ${constraint}`,
        ),
      );
    }
    const feed = await pull();
    expect(feed.incomes.map((income) => income.id)).toEqual([before]);
    expect(feed.expenses.map((row) => row.id)).toEqual([after]);
  });

  it.each([
    [
      'expense',
      (id: string, other: string) => putExpense(id, { categoryId: other }),
    ],
    ['income', (id: string) => putIncome(id)],
  ] as [string, (id: string, category: string) => ChangeOperation][])(
    'rejects an %s id that another space already uses',
    async (kind, put) => {
      const id = randomUUID();
      await push([put(id, categoryId)]);
      const other = await registerUser(context.app);
      const otherCategory = await firstCategoryId(context.app, other);
      const results = await pushChanges(context.app, other, [
        put(id, otherCategory),
      ]);
      expect(results).toMatchObject([
        { id, status: 'rejected', reason: ID_TAKEN },
      ]);
      const feed = await pull();
      expect([...feed.expenses, ...feed.incomes]).toMatchObject([
        { id, deleted: false },
      ]);
      const otherFeed = await pullChanges(context.app, other);
      expect([...otherFeed.expenses, ...otherFeed.incomes]).toEqual([]);
    },
  );

  it('accepts a row for a member who has left the space', async () => {
    const gone = await registerUser(context.app, 'Duncan');
    await withOwner((owner) =>
      owner.spaceMember.create({
        data: {
          spaceId: user.spaceId,
          userId: gone.id,
          role: 'MEMBER',
          leftAt: new Date(),
        },
      }),
    );
    const results = await push([
      expense(randomUUID(), { spentById: gone.id }),
      putIncome(randomUUID(), { memberId: gone.id }),
    ]);
    expect(results.map((result) => result.status)).toEqual([
      'applied',
      'applied',
    ]);
  });

  it('applies a full batch inside the transaction timeout', async () => {
    const operations = Array.from({ length: limits.maxOperations }, () =>
      expense(randomUUID()),
    );
    const results = await push(operations);
    expect(results.every((result) => result.status === 'applied')).toBe(true);
    expect((await pull()).expenses).toHaveLength(limits.maxOperations);
  });

  it('takes a full batch with the longest names', async () => {
    const results = await push(
      Array.from({ length: limits.maxOperations }, () =>
        expense(randomUUID(), {
          name: 'ç'.repeat(limits.nameMaxLength),
          spentById: user.id,
          kind: 'INSTALLMENT',
          totalCents: limits.maxCents,
          installments: limits.installments.max,
          firstInstallment: 1,
        }),
      ),
    );
    expect(results).toHaveLength(limits.maxOperations);
    expect(results.every(({ status }) => status === 'applied')).toBe(true);
  });

  it('refuses a batch above the ceiling', async () => {
    const response = await request(server())
      .post(`/spaces/${user.spaceId}/changes`)
      .set('Authorization', bearer(user))
      .send({
        operations: Array.from(
          { length: limits.maxOperations + 1 },
          () => ({}),
        ),
      })
      .expect(400);
    expect((response.body as { message: string[] }).message).toEqual([
      `Envie no máximo ${limits.maxOperations} operações por vez.`,
    ]);
  });

  it('keeps a goal with what was put in it, and edits both', async () => {
    const goalId = randomUUID();
    const contributionId = randomUUID();
    const results = await push([
      putGoal(goalId),
      putContribution(contributionId, { goalId }),
      putGoal(goalId, { name: 'Colchão', fixedCents: 0, endMonth: '2027-02' }),
      putContribution(contributionId, { goalId, amountCents: 35000 }),
    ]);
    expect(results.map((result) => result.status)).toEqual(
      Array(4).fill('applied'),
    );

    const feed = await pull();
    expect(feed.goals).toEqual([
      {
        id: goalId,
        name: 'Colchão',
        fixedCents: 0,
        percentBps: 1000,
        startMonth: '2026-12',
        endMonth: '2027-02',
        deleted: false,
      },
    ]);
    expect(feed.contributions).toEqual([
      {
        id: contributionId,
        goalId,
        month: '2026-12',
        amountCents: 35000,
        deleted: false,
      },
    ]);
  });

  it('buries a goal together with what was put in it', async () => {
    const goalId = randomUUID();
    const contributionId = randomUUID();
    await push([putGoal(goalId), putContribution(contributionId, { goalId })]);
    const { cursor } = await pull();

    const results = await push([
      remove('goal.delete', goalId),
      putContribution(randomUUID(), { goalId }),
    ]);
    expect(results).toMatchObject([
      { status: 'applied' },
      { status: 'rejected', reason: GOAL_NOT_FOUND },
    ]);
    const feed = await pull(cursor);
    expect(feed.goals).toMatchObject([{ id: goalId, deleted: true }]);
    expect(feed.contributions).toMatchObject([
      { id: contributionId, deleted: true },
    ]);
  });

  it('deletes what was put in a goal and leaves the goal', async () => {
    const goalId = randomUUID();
    const contributionId = randomUUID();
    await push([putGoal(goalId), putContribution(contributionId, { goalId })]);
    const { cursor } = await pull();

    const operation = remove('contribution.delete', contributionId);
    expect(await push([operation])).toEqual([
      { opId: operation.opId, id: contributionId, status: 'applied' },
    ]);
    const feed = await pull(cursor);
    expect(feed.cursor).toBeGreaterThan(cursor);
    expect(feed.goals).toEqual([]);
    expect(feed.contributions).toMatchObject([
      { id: contributionId, goalId, deleted: true },
    ]);
  });

  it('keeps one amount per goal and month, the last one sent', async () => {
    const goalId = randomUUID();
    const [first, second, nextMonth] = [
      randomUUID(),
      randomUUID(),
      randomUUID(),
    ];
    await push([
      putGoal(goalId),
      putContribution(first, { goalId, amountCents: 100 }),
      putContribution(nextMonth, { goalId, month: '2027-01' }),
    ]);
    const { cursor } = await pull();

    const results = await push([
      putContribution(second, { goalId, amountCents: 200 }),
    ]);
    expect(results).toMatchObject([{ status: 'applied' }]);
    const delivered = (await pull(cursor)).contributions;
    expect(delivered).toHaveLength(2);
    expect(delivered).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: first, deleted: true }),
        expect.objectContaining({
          id: second,
          amountCents: 200,
          deleted: false,
        }),
      ]),
    );
    const live = (await pull()).contributions.filter((row) => !row.deleted);
    expect(live.map((row) => row.id).sort()).toEqual(
      [second, nextMonth].sort(),
    );
  });

  it('refuses an amount in a month the goal does not cover', async () => {
    const goalId = randomUUID();
    const inside = randomUUID();
    const results = await push([
      putGoal(goalId, { startMonth: '2026-12', endMonth: '2027-01' }),
      putContribution(randomUUID(), { goalId, month: '2026-11' }),
      putContribution(randomUUID(), { goalId, month: '2027-02' }),
      putContribution(inside, { goalId, month: '2027-01' }),
    ]);
    expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
      'applied',
      CONTRIBUTION_OUTSIDE_GOAL,
      CONTRIBUTION_OUTSIDE_GOAL,
      'applied',
    ]);
    expect((await pull()).contributions.map((row) => row.id)).toEqual([inside]);
  });

  it('refuses a goal without a target', async () => {
    const results = await push([
      putGoal(randomUUID(), { fixedCents: 0, percentBps: 0 }),
    ]);
    expect(results).toMatchObject([{ status: 'rejected' }]);
    expect((await pull()).goals).toEqual([]);
  });

  it('keeps a limit, edits it and deletes it', async () => {
    const id = randomUUID();
    const results = await push([
      putBudget(id, { categoryId, endMonth: '2027-02' }),
      putBudget(id, { categoryId, fixedCents: 0, percentBps: 1500 }),
    ]);
    expect(results).toMatchObject([
      { status: 'applied' },
      { status: 'applied' },
    ]);
    expect((await pull()).budgets).toEqual([
      {
        id,
        categoryId,
        fixedCents: 0,
        percentBps: 1500,
        startMonth: '2026-12',
        endMonth: null,
        deleted: false,
      },
    ]);

    await push([remove('budget.delete', id)]);
    expect((await pull()).budgets).toMatchObject([{ id, deleted: true }]);
  });

  it('keeps one limit per category and month', async () => {
    const first = randomUUID();
    const later = randomUUID();
    const other = randomUUID();
    const results = await push([
      putCategory(other),
      putBudget(first, { categoryId, endMonth: '2027-02' }),
      putBudget(randomUUID(), { categoryId, startMonth: '2027-02' }),
      putBudget(later, { categoryId, startMonth: '2027-03' }),
      putBudget(first, { categoryId, endMonth: null }),
      putBudget(randomUUID(), { categoryId: other }),
      remove('budget.delete', later),
      putBudget(first, { categoryId, endMonth: null }),
    ]);
    expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
      'applied',
      'applied',
      BUDGET_OVERLAP,
      'applied',
      BUDGET_OVERLAP,
      'applied',
      'applied',
      'applied',
    ]);
  });

  it('refuses a limit for a category of another space and one out of the limits', async () => {
    const results = await push([
      putBudget(randomUUID()),
      putBudget(randomUUID(), { categoryId, fixedCents: 0 }),
      putBudget(randomUUID(), { categoryId, endMonth: '2026-11' }),
    ]);
    expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
      CATEGORY_NOT_FOUND,
      expect.any(String),
      expect.any(String),
    ]);
    expect(results.every(({ status }) => status === 'rejected')).toBe(true);
    expect((await pull()).budgets).toEqual([]);
  });

  it('keeps goals and limits within the whole of the incomes of a month', async () => {
    const goalId = randomUUID();
    const other = randomUUID();
    const results = await push([
      putCategory(other),
      putGoal(goalId, { percentBps: 6000 }),
      putBudget(randomUUID(), {
        categoryId,
        percentBps: 3000,
        startMonth: '2027-02',
      }),
      putBudget(randomUUID(), { categoryId: other, percentBps: 2000 }),
      putBudget(randomUUID(), {
        categoryId: other,
        percentBps: 2000,
        endMonth: '2027-01',
      }),
      putGoal(goalId, { percentBps: 8000 }),
      putGoal(randomUUID(), { percentBps: 0, fixedCents: 100 }),
    ]);
    expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
      'applied',
      'applied',
      'applied',
      SHARE_OVER,
      'applied',
      SHARE_OVER,
      'applied',
    ]);
  });

  it('keeps an objective with its deposits, and edits both', async () => {
    const before = await pull();
    const objectiveId = randomUUID();
    const [first, second] = [randomUUID(), randomUUID()];
    const results = await push([
      putObjective(objectiveId),
      putDeposit(first, { objectiveId }),
      putDeposit(second, { objectiveId }),
      putObjective(objectiveId, { name: ' Japão ', targetCents: 1200000 }),
      putDeposit(first, { objectiveId, month: '2027-01', amountCents: 45000 }),
    ]);
    expect(results.map((result) => result.status)).toEqual(
      Array(5).fill('applied'),
    );

    const feed = await pull(before.cursor);
    expect(feed.cursor).toBeGreaterThan(before.cursor);
    expect(feed.objectives).toEqual([
      {
        id: objectiveId,
        name: 'Japão',
        targetCents: 1200000,
        featured: false,
        deleted: false,
      },
    ]);
    expect(feed.deposits).toEqual([
      {
        id: second,
        objectiveId,
        month: '2026-12',
        amountCents: 30000,
        deleted: false,
      },
      {
        id: first,
        objectiveId,
        month: '2027-01',
        amountCents: 45000,
        deleted: false,
      },
    ]);
    const idle = await pull(feed.cursor);
    expect([idle.objectives, idle.deposits, idle.openingBalances]).toEqual([
      [],
      [],
      [],
    ]);
  });

  it('keeps one featured objective, the last one sent', async () => {
    const [first, second, plain] = [randomUUID(), randomUUID(), randomUUID()];
    await push([
      putObjective(first, { featured: true }),
      putObjective(plain, { name: 'Carro' }),
    ]);
    const { cursor } = await pull();

    const results = await push([
      putObjective(second, { name: 'Casa', featured: true }),
    ]);
    expect(results).toMatchObject([{ status: 'applied' }]);
    const delivered = (await pull(cursor)).objectives;
    expect(delivered).toHaveLength(2);
    expect(delivered).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: first, featured: false, deleted: false }),
        expect.objectContaining({ id: second, featured: true, deleted: false }),
      ]),
    );
    const featured = (await pull()).objectives.filter((row) => row.featured);
    expect(featured.map((row) => row.id)).toEqual([second]);
  });

  it('buries an objective together with its deposits', async () => {
    const objectiveId = randomUUID();
    const [first, second] = [randomUUID(), randomUUID()];
    await push([
      putObjective(objectiveId),
      putDeposit(first, { objectiveId }),
      putDeposit(second, { objectiveId }),
    ]);
    const { cursor } = await pull();

    const results = await push([
      remove('objective.delete', objectiveId),
      putDeposit(randomUUID(), { objectiveId }),
      putObjective(objectiveId, { featured: true }),
    ]);
    expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
      'applied',
      OBJECTIVE_NOT_FOUND,
      'applied',
    ]);
    const feed = await pull(cursor);
    expect(feed.objectives).toMatchObject([
      { id: objectiveId, featured: false, deleted: true },
    ]);
    expect(feed.deposits.map(({ id, deleted }) => ({ id, deleted }))).toEqual(
      expect.arrayContaining([
        { id: first, deleted: true },
        { id: second, deleted: true },
      ]),
    );
    expect(feed.deposits).toHaveLength(2);
  });

  it('deletes a deposit and leaves the objective', async () => {
    const objectiveId = randomUUID();
    const depositId = randomUUID();
    await push([
      putObjective(objectiveId),
      putDeposit(depositId, { objectiveId }),
    ]);
    const { cursor } = await pull();

    await push([remove('deposit.delete', depositId)]);
    const feed = await pull(cursor);
    expect(feed.objectives).toEqual([]);
    expect(feed.deposits).toMatchObject([
      { id: depositId, objectiveId, deleted: true },
    ]);
  });

  it('refuses a deposit for an objective of another space', async () => {
    const objectiveId = randomUUID();
    await push([putObjective(objectiveId)]);
    const other = await registerUser(context.app);
    const results = await pushChanges(context.app, other, [
      putDeposit(randomUUID(), { objectiveId }),
      putDeposit(randomUUID()),
    ]);
    expect(results).toMatchObject([
      { status: 'rejected', reason: OBJECTIVE_NOT_FOUND },
      { status: 'rejected', reason: OBJECTIVE_NOT_FOUND },
    ]);
    expect((await pull()).deposits).toEqual([]);
    expect((await pullChanges(context.app, other)).deposits).toEqual([]);
  });

  it('refuses an objective and a deposit out of the limits', async () => {
    const objectiveId = randomUUID();
    const results = await push([
      putObjective(objectiveId),
      putObjective(randomUUID(), { targetCents: 0 }),
      putObjective(randomUUID(), { name: ' ' }),
      {
        ...putObjective(randomUUID()),
        data: { ...objectiveFields(), featured: 'true' },
      },
      putDeposit(randomUUID(), { objectiveId, amountCents: 0 }),
      putDeposit(randomUUID(), { objectiveId, month: '2026-13' }),
      putOpening(randomUUID(), { amountCents: limits.maxCents + 1 }),
    ]);
    expect(results.map((result) => result.status)).toEqual([
      'applied',
      ...Array<string>(6).fill('rejected'),
    ]);
    expect(results[3].reason).toBe('Destaque inválido.');
    const feed = await pull();
    expect(feed.objectives.map((row) => row.id)).toEqual([objectiveId]);
    expect([feed.deposits, feed.openingBalances]).toEqual([[], []]);
  });

  it.each(objectiveCases.single.featured)(
    'featured: $puts leaves $featured',
    async (item) => {
      const ids: Record<string, string> = { a: randomUUID(), b: randomUUID() };
      await push(
        item.puts.map(({ key, featured }) =>
          putObjective(ids[key], { featured }),
        ),
      );
      const mine = Object.values(ids);
      const featured = (await pull()).objectives
        .filter((row) => mine.includes(row.id) && row.featured)
        .map((row) => row.id);
      expect(featured).toEqual(item.featured.map((key) => ids[key]));
    },
  );

  it.each(objectiveCases.single.opening)(
    'opening balance: $puts leaves $live',
    async (item) => {
      const ids: Record<string, string> = { a: randomUUID(), b: randomUUID() };
      await push(item.puts.map((key) => putOpening(ids[key])));
      const live = (await pull()).openingBalances
        .filter((row) => !row.deleted)
        .map((row) => row.id);
      expect(live).toEqual(item.live.map((key) => ids[key]));
    },
  );

  it('keeps one opening balance, the last one sent, negative or not', async () => {
    const [first, second] = [randomUUID(), randomUUID()];
    expect(await push([putOpening(first)])).toMatchObject([
      { status: 'applied' },
    ]);
    const { cursor, openingBalances } = await pull();
    expect(openingBalances).toEqual([
      { id: first, month: '2026-12', amountCents: 150000, deleted: false },
    ]);

    await push([putOpening(second, { month: '2026-10', amountCents: -5000 })]);
    const delivered = (await pull(cursor)).openingBalances;
    expect(delivered).toHaveLength(2);
    expect(delivered).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: first, deleted: true }),
        { id: second, month: '2026-10', amountCents: -5000, deleted: false },
      ]),
    );

    await push([putOpening(second, { month: '2026-10', amountCents: 0 })]);
    const live = (await pull()).openingBalances.filter((row) => !row.deleted);
    expect(live).toEqual([
      { id: second, month: '2026-10', amountCents: 0, deleted: false },
    ]);
  });

  it('deletes the opening balance', async () => {
    const id = randomUUID();
    await push([putOpening(id)]);
    const { cursor } = await pull();
    await push([remove('opening.delete', id)]);
    expect((await pull(cursor)).openingBalances).toMatchObject([
      { id, deleted: true },
    ]);
  });

  it('creates a category after the defaults, usable by an expense in the same batch', async () => {
    const petId = randomUUID();
    const expenseId = randomUUID();
    const results = await push([
      putCategory(petId),
      putExpense(expenseId, { categoryId: petId }),
      putCategory(randomUUID(), { name: 'pet' }),
      putCategory(randomUUID(), { name: 'Mercado' }),
    ]);
    expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
      'applied',
      'applied',
      CATEGORY_NAME_TAKEN,
      CATEGORY_NAME_TAKEN,
    ]);

    const feed = await pull();
    expect(feed.categories).toHaveLength(11);
    expect(feed.categories.find((category) => category.id === petId)).toEqual({
      id: petId,
      name: 'Pet',
      color: 'sage',
      icon: 'dots',
      position: 10,
      archived: false,
      deleted: false,
    });
  });

  it('compares category names without accents, case or outer spaces, and nothing else', async () => {
    const results = await push([
      putCategory(randomUUID(), { name: 'Saude' }),
      putCategory(randomUUID(), { name: ' SAÚDE ' }),
      putCategory(randomUUID(), { name: 'Pets' }),
      putCategory(randomUUID(), { name: 'Pet_' }),
      putCategory(randomUUID(), { name: '%' }),
    ]);
    expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
      CATEGORY_NAME_TAKEN,
      CATEGORY_NAME_TAKEN,
      'applied',
      'applied',
      'applied',
    ]);
  });

  it('keeps one category when two devices send the same name at once', async () => {
    const { pushes } = await withOwner((owner) =>
      owner.$transaction(async (holder) => {
        await holder.$executeRaw`SELECT id FROM spaces WHERE id = ${user.spaceId}::uuid FOR UPDATE`;
        const pushes = Promise.all([
          push([putCategory(randomUUID())]),
          push([putCategory(randomUUID(), { name: 'pet' })]),
        ]);
        let waiting = 0;
        while (waiting < 2) {
          [{ waiting }] = await holder.$queryRaw<
            { waiting: number }[]
          >`SELECT count(*)::int AS waiting FROM pg_locks WHERE NOT granted`;
        }
        return { pushes };
      }),
    );
    const results = await pushes;
    expect(
      results.map(([{ status, reason }]) => reason ?? status).sort(),
    ).toEqual([CATEGORY_NAME_TAKEN, 'applied'].sort());
    const pets = (await pull()).categories.filter(
      (category) => !category.deleted && category.name.toLowerCase() === 'pet',
    );
    expect(pets).toHaveLength(1);
  });

  it('recolors a category and keeps its place', async () => {
    const before = (await pull()).categories.find(
      (category) => category.id === categoryId,
    );
    await push([
      putCategory(categoryId, { name: 'Casa', color: 'plum', icon: 'home' }),
    ]);
    const after = (await pull()).categories.find(
      (category) => category.id === categoryId,
    );
    expect(after).toEqual({
      ...before,
      name: 'Casa',
      color: 'plum',
      icon: 'home',
    });
  });

  it('archives a category, keeps its expenses and frees its name', async () => {
    const petId = randomUUID();
    const [before, after] = [randomUUID(), randomUUID()];
    await push([putCategory(petId), putExpense(before, { categoryId: petId })]);
    const { cursor } = await pull();

    const archive = putCategory(petId, { archived: true });
    expect(await push([archive])).toEqual([
      { opId: archive.opId, id: petId, status: 'applied' },
    ]);
    const archived = await pull(cursor);
    expect(archived.cursor).toBeGreaterThan(cursor);
    expect(archived.categories).toMatchObject([
      { id: petId, archived: true, deleted: false },
    ]);
    expect(archived.expenses).toEqual([]);

    const results = await push([
      putExpense(after, { categoryId: petId }),
      putCategory(randomUUID()),
      putCategory(petId),
      putCategory(petId, { name: 'Bicho' }),
    ]);
    expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
      'applied',
      'applied',
      CATEGORY_NAME_TAKEN,
      'applied',
    ]);
    const feed = await pull();
    expect(feed.categories.find(({ id }) => id === petId)).toMatchObject({
      name: 'Bicho',
      archived: false,
    });
    expect(feed.expenses.map(({ id }) => id).sort()).toEqual(
      [before, after].sort(),
    );
    expect(feed.expenses.every((row) => !row.deleted)).toBe(true);
  });

  it('refuses to archive the last active category', async () => {
    const { categories } = await pull();
    const results = await push(
      categories.map(({ id, name, color, icon }) =>
        putCategory(id, { name, color, icon, archived: true }),
      ),
    );
    expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
      ...Array<string>(categories.length - 1).fill('applied'),
      CATEGORY_LAST_ACTIVE,
    ]);
    const active = (await pull()).categories.filter(
      (category) => !category.archived,
    );
    expect(active.map(({ id }) => id)).toEqual([categories.at(-1)?.id]);
  });

  it('refuses a category whose archived is not a boolean', async () => {
    const operation = putCategory(categoryId);
    const results = await push([
      { ...operation, data: { ...categoryFields(), archived: 'true' } },
    ]);
    expect(results).toMatchObject([
      { status: 'rejected', reason: 'Arquivamento inválido.' },
    ]);
    expect(
      (await pull()).categories.every((category) => !category.archived),
    ).toBe(true);
  });

  it.each(['ontem', '-1', '1.5', '2147483648', '99999999999999999999'])(
    'refuses the cursor %s',
    async (since) => {
      const response = await request(server())
        .get(`/spaces/${user.spaceId}/changes`)
        .query({ since })
        .set('Authorization', bearer(user))
        .expect(400);
      expect((response.body as { message: string[] }).message).toEqual([
        'Cursor inválido.',
      ]);
    },
  );
});
