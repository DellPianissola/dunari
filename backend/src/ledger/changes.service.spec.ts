import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { putExpense, putIncome, remove } from '../../test/ledger-fixtures';
import type { Db, Tx } from '../prisma/db';
import {
  CATEGORY_NOT_FOUND,
  ChangesService,
  ID_TAKEN,
  NOT_A_MEMBER,
  NOT_APPLIED,
} from './changes.service';

const USER = randomUUID();
const SPACE = randomUUID();
const LIVE = { deletedAt: null };
const TOMBSTONE = { deletedAt: new Date('2026-12-01T00:00:00.000Z') };
const written = { count: 1 };
const untouched = { count: 0 };

function syncedTable() {
  return {
    findFirst: jest.fn().mockResolvedValue(null),
    findMany: jest.fn().mockResolvedValue([]),
    updateMany: jest.fn().mockResolvedValue(untouched),
    createMany: jest.fn().mockResolvedValue(written),
  };
}

function fakeTx() {
  return {
    $executeRaw: jest.fn().mockResolvedValue(0),
    $queryRaw: jest.fn().mockResolvedValue([{ seq: 7 }]),
    appliedOperation: { createMany: jest.fn().mockResolvedValue(written) },
    space: { findUniqueOrThrow: jest.fn().mockResolvedValue({ changeSeq: 7 }) },
    category: {
      findFirst: jest.fn().mockResolvedValue({ id: randomUUID() }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    spaceMember: { findFirst: jest.fn().mockResolvedValue(null) },
    expense: syncedTable(),
    income: syncedTable(),
  };
}

describe('ChangesService', () => {
  let tx: ReturnType<typeof fakeTx>;
  let asUser: jest.Mock;
  let service: ChangesService;

  const push = async (operations: unknown[]) =>
    (await service.push(USER, SPACE, operations)).results;
  const statements = () =>
    (tx.$executeRaw.mock.calls as [string[]][]).map(([sql]) => sql.join('?'));

  beforeEach(() => {
    tx = fakeTx();
    asUser = jest.fn((_: string, run: (tx: Tx) => unknown) =>
      run(tx as unknown as Tx),
    );
    service = new ChangesService({ asUser } as unknown as Db);
  });
  afterEach(() => jest.restoreAllMocks());

  it('runs the batch as the user, with an explicit timeout', async () => {
    await push([]);
    expect(asUser).toHaveBeenCalledWith(USER, expect.any(Function), {
      timeout: expect.any(Number) as number,
    });
  });

  it('creates a new row in the space of the route', async () => {
    const operation = putIncome(randomUUID());
    expect(await push([operation])).toEqual([
      { opId: operation.opId, id: operation.id, status: 'applied' },
    ]);
    expect(tx.income.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ id: operation.id, spaceId: SPACE })],
      skipDuplicates: true,
    });
    expect(tx.income.updateMany).not.toHaveBeenCalled();
  });

  it('updates a live row, and only while it is live', async () => {
    tx.expense.findFirst.mockResolvedValue(LIVE);
    tx.expense.updateMany.mockResolvedValue(written);
    const operation = putExpense(randomUUID());
    await push([operation]);
    expect(tx.expense.updateMany).toHaveBeenCalledWith({
      where: { id: operation.id, spaceId: SPACE, deletedAt: null },
      data: expect.objectContaining({ changeSeq: 7 }) as object,
    });
    expect(tx.expense.createMany).not.toHaveBeenCalled();
  });

  it.each([
    ['expense', (id: string) => putExpense(id)],
    ['income', (id: string) => putIncome(id)],
  ] as const)(
    'answers applied without writing when the %s is a tombstone',
    async (table, put) => {
      tx[table].findFirst.mockResolvedValue(TOMBSTONE);
      const [result] = await push([put(randomUUID())]);
      expect(result.status).toBe('applied');
      expect(tx[table].updateMany).not.toHaveBeenCalled();
      expect(tx[table].createMany).not.toHaveBeenCalled();
      expect(tx.$queryRaw).not.toHaveBeenCalled();
    },
  );

  it('answers applied without writing when the operation id was already applied', async () => {
    tx.appliedOperation.createMany.mockResolvedValue(untouched);
    const operation = putExpense(randomUUID());
    expect(await push([operation])).toEqual([
      { opId: operation.opId, id: operation.id, status: 'applied' },
    ]);
    expect(tx.appliedOperation.createMany).toHaveBeenCalledWith({
      data: [{ spaceId: SPACE, opId: operation.opId }],
      skipDuplicates: true,
    });
    expect(tx.category.findFirst).not.toHaveBeenCalled();
    expect(tx.expense.createMany).not.toHaveBeenCalled();
  });

  it('rejects an id that exists out of reach and undoes the operation', async () => {
    tx.income.createMany.mockResolvedValue(untouched);
    const [result] = await push([putIncome(randomUUID())]);
    expect(result).toMatchObject({ status: 'rejected', reason: ID_TAKEN });
    expect(statements()).toEqual([
      'SAVEPOINT step',
      'ROLLBACK TO SAVEPOINT step',
      'RELEASE SAVEPOINT step',
    ]);
  });

  it('rejects an unknown category and a person outside the space', async () => {
    tx.category.findFirst.mockResolvedValueOnce(null);
    const results = await push([
      putExpense(randomUUID()),
      putExpense(randomUUID(), { spentById: USER }),
      putIncome(randomUUID(), { memberId: USER }),
    ]);
    expect(results.map((result) => result.reason)).toEqual([
      CATEGORY_NOT_FOUND,
      NOT_A_MEMBER,
      NOT_A_MEMBER,
    ]);
  });

  it('accepts a member whatever the date they left', async () => {
    tx.spaceMember.findFirst.mockResolvedValue({ userId: USER });
    const [result] = await push([putIncome(randomUUID(), { memberId: USER })]);
    expect(result.status).toBe('applied');
    expect(tx.spaceMember.findFirst).toHaveBeenCalledWith({
      where: { spaceId: SPACE, userId: USER },
      select: { userId: true },
    });
  });

  it('rejects only the operation the database refuses, and logs no row', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    tx.income.createMany
      .mockRejectedValueOnce(
        new Error('Failing row contains (Salário, 650000)'),
      )
      .mockResolvedValue(written);
    const results = await push([
      putIncome(randomUUID()),
      putIncome(randomUUID()),
    ]);
    expect(results).toMatchObject([
      { status: 'rejected', reason: NOT_APPLIED },
      { status: 'applied' },
    ]);
    expect(statements()).toEqual([
      'SAVEPOINT step',
      'ROLLBACK TO SAVEPOINT step',
      'RELEASE SAVEPOINT step',
      'SAVEPOINT step',
      'RELEASE SAVEPOINT step',
    ]);
    expect(warn.mock.calls).toEqual([
      ['income.put refused by the database (unknown)'],
    ]);
  });

  it('rejects what it cannot parse without touching the database', async () => {
    const operation = putIncome(randomUUID(), { amountCents: 0 });
    expect(await push([operation, null])).toMatchObject([
      { opId: operation.opId, id: operation.id, status: 'rejected' },
      { opId: '', id: '', status: 'rejected' },
    ]);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    expect(tx.appliedOperation.createMany).not.toHaveBeenCalled();
  });

  it.each([
    ['expense.delete', 'expense'],
    ['income.delete', 'income'],
  ] as const)(
    '%s leaves a tombstone on a live row only',
    async (type, table) => {
      const id = randomUUID();
      await push([remove(type, id)]);
      expect(tx[table].updateMany).not.toHaveBeenCalled();

      tx[table].findFirst.mockResolvedValue(TOMBSTONE);
      await push([remove(type, id)]);
      expect(tx[table].updateMany).not.toHaveBeenCalled();
      expect(tx.$queryRaw).not.toHaveBeenCalled();

      tx[table].findFirst.mockResolvedValue(LIVE);
      tx[table].updateMany.mockResolvedValue(written);
      await push([remove(type, id)]);
      expect(tx[table].updateMany).toHaveBeenCalledWith({
        where: { id, spaceId: SPACE, deletedAt: null },
        data: { deletedAt: expect.any(Date) as Date, changeSeq: 7 },
      });
    },
  );

  it('pulls what changed after the cursor, tombstones included', async () => {
    const category = {
      id: randomUUID(),
      name: 'Moradia',
      color: 'copper',
      icon: 'home',
      position: 0,
      archivedAt: null,
      deletedAt: TOMBSTONE.deletedAt,
    };
    tx.category.findMany.mockResolvedValue([category]);
    tx.income.findMany.mockResolvedValue([
      {
        id: randomUUID(),
        name: 'Salário',
        month: new Date('2026-12-01T00:00:00.000Z'),
        amountCents: 650000,
        memberId: null,
        deletedAt: TOMBSTONE.deletedAt,
      },
    ]);
    const feed = await service.pull(USER, SPACE, 3);
    expect(feed.cursor).toBe(7);
    expect(feed.categories).toMatchObject([{ archived: false, deleted: true }]);
    expect(feed.incomes).toMatchObject([{ month: '2026-12', deleted: true }]);
    expect(tx.expense.findMany).toHaveBeenCalledWith({
      where: { spaceId: SPACE, changeSeq: { gt: 3 } },
      orderBy: { changeSeq: 'asc' },
    });
  });
});
