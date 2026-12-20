import { randomUUID } from 'node:crypto';
import request from 'supertest';
import limits from '../../shared/ledger.json';
import {
  CATEGORY_NOT_FOUND,
  ID_TAKEN,
  NOT_APPLIED,
} from '../src/ledger/changes.service';
import type { ChangeOperation } from '../src/ledger/domain/operations';
import { bearer, registerUser, type TestUser } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';
import { putExpense, putIncome, remove } from './ledger-fixtures';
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
