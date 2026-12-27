import { randomUUID } from 'node:crypto';
import { Logger, NotFoundException } from '@nestjs/common';
import shared from '../../../shared/categories.json';
import {
  putBudget,
  putCategory,
  putContribution,
  putDeposit,
  putExpense,
  putGoal,
  putIncome,
  putObjective,
  putOpening,
  putPaymentMethod,
  remove,
} from '../../test/ledger-fixtures';
import type { Db, Tx } from '../prisma/db';
import {
  BUDGET_OVERLAP,
  SHARE_OVER,
  CATEGORY_LAST_ACTIVE,
  CATEGORY_NAME_TAKEN,
  CATEGORY_NOT_FOUND,
  ChangesService,
  CONTRIBUTION_OUTSIDE_GOAL,
  GOAL_NOT_FOUND,
  ID_TAKEN,
  NOT_A_MEMBER,
  NOT_APPLIED,
  OBJECTIVE_NOT_FOUND,
  PAYMENT_METHOD_NAME_TAKEN,
  PAYMENT_METHOD_NOT_FOUND,
} from './changes.service';

const USER = randomUUID();
const SPACE = randomUUID();
const LIVE = { deletedAt: null };
const TOMBSTONE = { deletedAt: new Date('2026-12-01T00:00:00.000Z') };
const DECEMBER = new Date('2026-12-01T00:00:00.000Z');
const OPEN_GOAL = { startMonth: DECEMBER, endMonth: null };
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
    space: { findUnique: jest.fn().mockResolvedValue({ changeSeq: 7 }) },
    category: {
      ...syncedTable(),
      findFirst: jest.fn().mockResolvedValue({ id: randomUUID() }),
      aggregate: jest.fn().mockResolvedValue({ _max: { position: 9 } }),
    },
    paymentMethod: {
      ...syncedTable(),
      aggregate: jest.fn().mockResolvedValue({ _max: { position: 3 } }),
    },
    budget: syncedTable(),
    goal: syncedTable(),
    goalContribution: syncedTable(),
    objective: syncedTable(),
    objectiveDeposit: syncedTable(),
    openingBalance: syncedTable(),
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

  it('answers 404 when the space is out of reach by the time it runs', async () => {
    tx.space.findUnique.mockResolvedValue(null);
    const operation = putIncome(randomUUID());
    await expect(service.pull(USER, SPACE, 0)).rejects.toThrow(
      NotFoundException,
    );
    await expect(push([operation])).rejects.toThrow(NotFoundException);
    expect(tx.appliedOperation.createMany).not.toHaveBeenCalled();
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

  it('keeps a limit for a live category of the space', async () => {
    const categoryId = randomUUID();
    const operation = putBudget(randomUUID(), {
      categoryId,
      endMonth: '2027-02',
    });
    expect(await push([operation])).toMatchObject([{ status: 'applied' }]);
    expect(tx.category.findFirst).toHaveBeenCalledWith({
      where: { id: categoryId, spaceId: SPACE, deletedAt: null },
      select: { id: true },
    });
    expect(tx.budget.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          id: operation.id,
          spaceId: SPACE,
          startMonth: DECEMBER,
          endMonth: new Date('2027-02-01T00:00:00.000Z'),
        }),
      ],
      skipDuplicates: true,
    });
  });

  it('refuses a limit for a category it cannot see', async () => {
    tx.category.findFirst.mockResolvedValue(null);
    expect(await push([putBudget(randomUUID())])).toMatchObject([
      { status: 'rejected', reason: CATEGORY_NOT_FOUND },
    ]);
    expect(tx.budget.createMany).not.toHaveBeenCalled();
  });

  it('refuses a limit that crosses another of the same category', async () => {
    const categoryId = randomUUID();
    const operation = putBudget(randomUUID(), { categoryId });
    tx.budget.findMany.mockResolvedValue([
      { startMonth: new Date('2027-03-01T00:00:00.000Z'), endMonth: null },
    ]);
    expect(await push([operation])).toMatchObject([
      { status: 'rejected', reason: BUDGET_OVERLAP },
    ]);
    expect(tx.budget.findMany).toHaveBeenCalledWith({
      where: {
        spaceId: SPACE,
        categoryId,
        id: { not: operation.id },
        deletedAt: null,
      },
      select: { startMonth: true, endMonth: true },
    });
    expect(tx.budget.createMany).not.toHaveBeenCalled();
  });

  it('refuses a share of the incomes that goals and limits already took', async () => {
    const taken = (percentBps: number) => [
      { percentBps, startMonth: DECEMBER, endMonth: null },
    ];
    tx.goal.findMany.mockResolvedValue(taken(6000));
    tx.budget.findMany.mockResolvedValue(taken(3500));
    const goal = putGoal(randomUUID(), { percentBps: 1000 });

    expect(await push([goal])).toMatchObject([
      { status: 'rejected', reason: SHARE_OVER },
    ]);
    expect(tx.goal.findMany).toHaveBeenCalledWith({
      where: {
        spaceId: SPACE,
        id: { not: goal.id },
        deletedAt: null,
        percentBps: { gt: 0 },
      },
      select: { percentBps: true, startMonth: true, endMonth: true },
    });

    tx.goal.findFirst.mockResolvedValue({ deletedAt: null, ...taken(1000)[0] });
    expect(
      await push([putGoal(goal.id, { percentBps: 1000, endMonth: '2027-03' })]),
    ).toMatchObject([{ status: 'applied' }]);
    tx.goal.findFirst.mockResolvedValue(null);

    tx.budget.findMany.mockResolvedValue(taken(3000));
    expect(
      await push([putGoal(randomUUID(), { percentBps: 1000 })]),
    ).toMatchObject([{ status: 'applied' }]);
  });

  it('keeps a limit that ends before the next one starts', async () => {
    tx.budget.findMany.mockResolvedValue([
      { startMonth: new Date('2027-03-01T00:00:00.000Z'), endMonth: null },
    ]);
    const closed = putBudget(randomUUID(), { endMonth: '2027-02' });
    expect(await push([closed])).toMatchObject([{ status: 'applied' }]);
  });

  it('creates a goal and refuses an amount for a goal it cannot see', async () => {
    const goal = putGoal(randomUUID());
    const results = await push([goal, putContribution(randomUUID())]);
    expect(results).toMatchObject([
      { status: 'applied' },
      { status: 'rejected', reason: GOAL_NOT_FOUND },
    ]);
    expect(tx.goal.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          id: goal.id,
          spaceId: SPACE,
          startMonth: new Date('2026-12-01T00:00:00.000Z'),
          endMonth: null,
        }),
      ],
      skipDuplicates: true,
    });
    expect(tx.goalContribution.createMany).not.toHaveBeenCalled();
  });

  it('keeps an amount for a live goal of the space', async () => {
    const goalId = randomUUID();
    tx.goal.findFirst.mockResolvedValue(OPEN_GOAL);
    const [result] = await push([putContribution(randomUUID(), { goalId })]);
    expect(result.status).toBe('applied');
    expect(tx.goal.findFirst).toHaveBeenCalledWith({
      where: { id: goalId, spaceId: SPACE, deletedAt: null },
      select: { startMonth: true, endMonth: true },
    });
  });

  it('refuses an amount in a month the goal does not cover', async () => {
    tx.goal.findFirst.mockResolvedValue({
      startMonth: DECEMBER,
      endMonth: new Date('2027-01-01T00:00:00.000Z'),
    });
    const results = await push([
      putContribution(randomUUID(), { month: '2026-11' }),
      putContribution(randomUUID(), { month: '2027-02' }),
      putContribution(randomUUID(), { month: '2027-01' }),
    ]);
    expect(results.map(({ status, reason }) => reason ?? status)).toEqual([
      CONTRIBUTION_OUTSIDE_GOAL,
      CONTRIBUTION_OUTSIDE_GOAL,
      'applied',
    ]);
    expect(tx.goalContribution.createMany).toHaveBeenCalledTimes(1);
  });

  it('buries any other amount of the same goal and month', async () => {
    const goalId = randomUUID();
    tx.goal.findFirst.mockResolvedValue(OPEN_GOAL);
    const operation = putContribution(randomUUID(), { goalId });
    await push([operation]);
    expect(tx.goalContribution.updateMany.mock.calls).toEqual([
      [
        {
          where: {
            spaceId: SPACE,
            goalId,
            month: DECEMBER,
            id: { not: operation.id },
            deletedAt: null,
          },
          data: { deletedAt: expect.any(Date) as Date, changeSeq: 7 },
        },
      ],
    ]);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('leaves the other amounts alone when the put is refused', async () => {
    tx.goal.findFirst.mockResolvedValue(OPEN_GOAL);
    tx.goalContribution.createMany.mockResolvedValue(untouched);
    const operation = putContribution(randomUUID());
    const [result] = await push([operation]);
    expect(result.reason).toBe(ID_TAKEN);
    expect(
      tx.goalContribution.updateMany.mock.calls.map(
        ([{ where }]: [{ where: object }]) => where,
      ),
    ).toEqual([{ id: operation.id, spaceId: SPACE, deletedAt: null }]);
  });

  it('buries what was put in a goal together with it', async () => {
    const id = randomUUID();
    tx.goal.findFirst.mockResolvedValue(LIVE);
    tx.goal.updateMany.mockResolvedValue(written);
    tx.goalContribution.updateMany.mockResolvedValue(written);

    await push([remove('goal.delete', id)]);

    const tombstone = {
      deletedAt: expect.any(Date) as Date,
      changeSeq: 7,
    };
    expect(tx.goalContribution.updateMany.mock.calls).toEqual([
      [
        {
          where: { goalId: id, spaceId: SPACE, deletedAt: null },
          data: tombstone,
        },
      ],
    ]);
    expect(tx.goal.updateMany).toHaveBeenCalledWith({
      where: { id, spaceId: SPACE, deletedAt: null },
      data: tombstone,
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('leaves the amounts alone when the goal is not live', async () => {
    await push([remove('goal.delete', randomUUID())]);
    tx.goal.findFirst.mockResolvedValue(TOMBSTONE);
    await push([remove('goal.delete', randomUUID())]);
    expect(tx.goalContribution.updateMany).not.toHaveBeenCalled();
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('creates an objective and leaves the others alone when it is not featured', async () => {
    const operation = putObjective(randomUUID());
    const [result] = await push([operation]);
    expect(result.status).toBe('applied');
    expect(tx.objective.createMany).toHaveBeenCalledWith({
      data: [
        {
          id: operation.id,
          spaceId: SPACE,
          name: 'Viagem',
          targetCents: 800000,
          featured: false,
          changeSeq: 7,
        },
      ],
      skipDuplicates: true,
    });
    expect(tx.objective.updateMany).not.toHaveBeenCalled();
  });

  it('unfeatures the other objectives with the sequence of the featured put', async () => {
    const operation = putObjective(randomUUID(), { featured: true });
    await push([operation]);
    expect(tx.objective.updateMany.mock.calls).toEqual([
      [
        {
          where: {
            spaceId: SPACE,
            id: { not: operation.id },
            featured: true,
            deletedAt: null,
          },
          data: { featured: false, changeSeq: 7 },
        },
      ],
    ]);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('leaves the featured objective alone when the put is refused', async () => {
    tx.objective.createMany.mockResolvedValue(untouched);
    const operation = putObjective(randomUUID(), { featured: true });
    const [result] = await push([operation]);
    expect(result.reason).toBe(ID_TAKEN);
    expect(
      tx.objective.updateMany.mock.calls.map(
        ([{ where }]: [{ where: object }]) => where,
      ),
    ).toEqual([{ id: operation.id, spaceId: SPACE, deletedAt: null }]);
  });

  it('buries the deposits of an objective together with it', async () => {
    const id = randomUUID();
    tx.objective.findFirst.mockResolvedValue(LIVE);
    tx.objective.updateMany.mockResolvedValue(written);

    await push([remove('objective.delete', id)]);

    const tombstone = { deletedAt: expect.any(Date) as Date, changeSeq: 7 };
    expect(tx.objectiveDeposit.updateMany.mock.calls).toEqual([
      [
        {
          where: { objectiveId: id, spaceId: SPACE, deletedAt: null },
          data: tombstone,
        },
      ],
    ]);
    expect(tx.objective.updateMany).toHaveBeenCalledWith({
      where: { id, spaceId: SPACE, deletedAt: null },
      data: tombstone,
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('leaves the deposits alone when the objective is not live', async () => {
    await push([remove('objective.delete', randomUUID())]);
    tx.objective.findFirst.mockResolvedValue(TOMBSTONE);
    await push([remove('objective.delete', randomUUID())]);
    expect(tx.objectiveDeposit.updateMany).not.toHaveBeenCalled();
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('refuses a deposit for an objective it cannot see', async () => {
    const objectiveId = randomUUID();
    const [result] = await push([putDeposit(randomUUID(), { objectiveId })]);
    expect(result).toMatchObject({
      status: 'rejected',
      reason: OBJECTIVE_NOT_FOUND,
    });
    expect(tx.objective.findFirst).toHaveBeenCalledWith({
      where: { id: objectiveId, spaceId: SPACE, deletedAt: null },
      select: { id: true },
    });
    expect(tx.objectiveDeposit.createMany).not.toHaveBeenCalled();
    expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.objective.findFirst.mock.invocationCallOrder[0],
    );
  });

  it('keeps every deposit of a live objective of the space', async () => {
    const objectiveId = randomUUID();
    tx.objective.findFirst.mockResolvedValue({ id: objectiveId });
    const operations = [
      putDeposit(randomUUID(), { objectiveId }),
      putDeposit(randomUUID(), { objectiveId }),
    ];
    const results = await push(operations);
    expect(results.map((result) => result.status)).toEqual([
      'applied',
      'applied',
    ]);
    expect(tx.objectiveDeposit.createMany).toHaveBeenCalledWith({
      data: [
        {
          id: operations[0].id,
          spaceId: SPACE,
          objectiveId,
          month: DECEMBER,
          amountCents: 30000,
          changeSeq: 7,
        },
      ],
      skipDuplicates: true,
    });
    expect(tx.objectiveDeposit.updateMany).not.toHaveBeenCalled();
  });

  it('buries the previous opening balance with the sequence of the new one', async () => {
    const operation = putOpening(randomUUID(), { amountCents: -5000 });
    const [result] = await push([operation]);
    expect(result.status).toBe('applied');
    expect(tx.openingBalance.createMany).toHaveBeenCalledWith({
      data: [
        {
          id: operation.id,
          spaceId: SPACE,
          month: DECEMBER,
          amountCents: -5000,
          changeSeq: 7,
        },
      ],
      skipDuplicates: true,
    });
    expect(tx.openingBalance.updateMany.mock.calls).toEqual([
      [
        {
          where: { spaceId: SPACE, id: { not: operation.id }, deletedAt: null },
          data: { deletedAt: expect.any(Date) as Date, changeSeq: 7 },
        },
      ],
    ]);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('leaves the opening balance alone when the put is refused', async () => {
    tx.openingBalance.createMany.mockResolvedValue(untouched);
    const operation = putOpening(randomUUID());
    const [result] = await push([operation]);
    expect(result.reason).toBe(ID_TAKEN);
    expect(
      tx.openingBalance.updateMany.mock.calls.map(
        ([{ where }]: [{ where: object }]) => where,
      ),
    ).toEqual([{ id: operation.id, spaceId: SPACE, deletedAt: null }]);
  });

  it.each([
    ['deposit.delete', 'objectiveDeposit'],
    ['opening.delete', 'openingBalance'],
  ] as const)('%s leaves a tombstone on a live row', async (type, table) => {
    const id = randomUUID();
    tx[table].findFirst.mockResolvedValue(LIVE);
    tx[table].updateMany.mockResolvedValue(written);
    await push([remove(type, id)]);
    expect(tx[table].updateMany.mock.calls).toEqual([
      [
        {
          where: { id, spaceId: SPACE, deletedAt: null },
          data: { deletedAt: expect.any(Date) as Date, changeSeq: 7 },
        },
      ],
    ]);
  });

  it('puts a new category after the last one', async () => {
    tx.category.findFirst.mockResolvedValue(null);
    const operation = putCategory(randomUUID());
    const [result] = await push([operation]);
    expect(result.status).toBe('applied');
    expect(tx.category.createMany).toHaveBeenCalledWith({
      data: [
        {
          id: operation.id,
          spaceId: SPACE,
          name: 'Pet',
          color: 'sage',
          icon: 'dots',
          archivedAt: null,
          position: 10,
          changeSeq: 7,
        },
      ],
      skipDuplicates: true,
    });
  });

  it('edits a category without moving it', async () => {
    tx.category.findFirst.mockResolvedValue(LIVE);
    tx.category.updateMany.mockResolvedValue(written);
    await push([putCategory(randomUUID())]);
    const [{ data }] = tx.category.updateMany.mock.calls[0] as [
      { data: Record<string, unknown> },
    ];
    expect(data).toEqual({
      name: 'Pet',
      color: 'sage',
      icon: 'dots',
      archivedAt: null,
      changeSeq: 7,
    });
    expect(tx.category.aggregate).not.toHaveBeenCalled();
  });

  it('archives a category with a date, whatever the names of the others', async () => {
    tx.category.findFirst.mockResolvedValue(LIVE);
    tx.category.updateMany.mockResolvedValue(written);
    tx.category.findMany.mockResolvedValue([{ name: 'Pet' }]);
    const [result] = await push([
      putCategory(randomUUID(), { archived: true }),
    ]);
    expect(result.status).toBe('applied');
    const [{ data }] = tx.category.updateMany.mock.calls[0] as [
      { data: Record<string, unknown> },
    ];
    expect(data).toEqual({
      name: 'Pet',
      color: 'sage',
      icon: 'dots',
      archivedAt: expect.any(Date) as Date,
      changeSeq: 7,
    });
  });

  it('refuses to archive the last active category of the space', async () => {
    tx.category.findFirst.mockResolvedValue(LIVE);
    const operation = putCategory(randomUUID(), { archived: true });
    const [result] = await push([operation]);
    expect(result).toMatchObject({
      status: 'rejected',
      reason: CATEGORY_LAST_ACTIVE,
    });
    expect(tx.category.findMany).toHaveBeenCalledWith({
      where: {
        spaceId: SPACE,
        id: { not: operation.id },
        deletedAt: null,
        archivedAt: null,
      },
      select: { name: true },
    });
    expect(tx.category.updateMany).not.toHaveBeenCalled();
    expect(tx.category.createMany).not.toHaveBeenCalled();
  });

  it.each(shared.archiving.cases)(
    'with $otherActive other active categories, archiving allowed is $allowed',
    async ({ otherActive, allowed }) => {
      tx.category.findFirst.mockResolvedValue(LIVE);
      tx.category.updateMany.mockResolvedValue(written);
      tx.category.findMany.mockResolvedValue(
        Array.from({ length: otherActive }, () => ({ name: 'Outra' })),
      );
      const [result] = await push([
        putCategory(randomUUID(), { archived: true }),
      ]);
      expect(result).toMatchObject(
        allowed
          ? { status: 'applied' }
          : { status: 'rejected', reason: shared.archiving.lastActive },
      );
    },
  );

  it('keeps the date of a category that was already archived', async () => {
    const archivedAt = new Date('2026-11-02T10:00:00Z');
    tx.category.findFirst.mockResolvedValue({ ...LIVE, archivedAt });
    tx.category.updateMany.mockResolvedValue(written);
    tx.category.findMany.mockResolvedValue([{ name: 'Outra' }]);
    await push([putCategory(randomUUID(), { archived: true })]);
    const [{ data }] = tx.category.updateMany.mock.calls[0] as [
      { data: Record<string, unknown> },
    ];
    expect(data.archivedAt).toBe(archivedAt);
  });

  it.each(['Pet', 'PÉT ', 'pet'])(
    'refuses a second live category when one is named %j',
    async (taken) => {
      tx.category.findFirst.mockResolvedValue(null);
      tx.category.findMany.mockResolvedValue([
        { name: 'Pets' },
        { name: taken },
      ]);
      const operation = putCategory(randomUUID());
      const [result] = await push([operation]);
      expect(result).toMatchObject({
        status: 'rejected',
        reason: CATEGORY_NAME_TAKEN,
      });
      expect(tx.category.findMany).toHaveBeenCalledWith({
        where: {
          spaceId: SPACE,
          id: { not: operation.id },
          deletedAt: null,
          archivedAt: null,
        },
        select: { name: true },
      });
      expect(tx.category.createMany).not.toHaveBeenCalled();
    },
  );

  describe('payment methods', () => {
    it('creates one after the last of the space', async () => {
      const operation = putPaymentMethod(randomUUID(), { closingDay: 20 });
      expect(await push([operation])).toMatchObject([{ status: 'applied' }]);
      expect(tx.paymentMethod.createMany).toHaveBeenCalledWith({
        data: [
          {
            id: operation.id,
            spaceId: SPACE,
            name: 'Nubank',
            color: 'plum',
            ownerId: null,
            closingDay: 20,
            archivedAt: null,
            position: 4,
            changeSeq: 7,
          },
        ],
        skipDuplicates: true,
      });
    });

    it('refuses a name another active one has, and an owner from outside the space', async () => {
      tx.paymentMethod.findMany.mockResolvedValue([{ name: 'nubank' }]);
      expect(await push([putPaymentMethod(randomUUID())])).toMatchObject([
        { status: 'rejected', reason: PAYMENT_METHOD_NAME_TAKEN },
      ]);
      expect(
        await push([putPaymentMethod(randomUUID(), { ownerId: randomUUID() })]),
      ).toMatchObject([{ status: 'rejected', reason: NOT_A_MEMBER }]);
      expect(tx.paymentMethod.createMany).not.toHaveBeenCalled();
    });

    it('takes an owner who is in the space', async () => {
      tx.spaceMember.findFirst.mockResolvedValue({ userId: USER });
      const operation = putPaymentMethod(randomUUID(), { ownerId: USER });
      expect(await push([operation])).toMatchObject([{ status: 'applied' }]);
      expect(tx.spaceMember.findFirst).toHaveBeenCalledWith({
        where: { spaceId: SPACE, userId: USER },
        select: { userId: true },
      });
      expect(tx.paymentMethod.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({ ownerId: USER })],
        skipDuplicates: true,
      });
    });

    it('refuses to bring one back when another active one took its name', async () => {
      const archivedAt = new Date('2026-11-02T00:00:00.000Z');
      tx.paymentMethod.findFirst.mockResolvedValue({ ...LIVE, archivedAt });
      tx.paymentMethod.findMany.mockResolvedValue([{ name: 'Nubank' }]);
      const operation = putPaymentMethod(randomUUID(), { archived: false });
      expect(await push([operation])).toMatchObject([
        { status: 'rejected', reason: PAYMENT_METHOD_NAME_TAKEN },
      ]);
      expect(tx.paymentMethod.findMany).toHaveBeenCalledWith({
        where: {
          spaceId: SPACE,
          id: { not: operation.id },
          deletedAt: null,
          archivedAt: null,
        },
        select: { name: true },
      });
      expect(tx.paymentMethod.updateMany).not.toHaveBeenCalled();
    });

    it('archives one whatever its name, keeping when it was archived', async () => {
      const archivedAt = new Date('2026-11-02T00:00:00.000Z');
      tx.paymentMethod.findFirst.mockResolvedValue({ ...LIVE, archivedAt });
      tx.paymentMethod.updateMany.mockResolvedValue(written);
      tx.paymentMethod.findMany.mockResolvedValue([{ name: 'Nubank' }]);
      const operation = putPaymentMethod(randomUUID(), { archived: true });
      expect(await push([operation])).toMatchObject([{ status: 'applied' }]);
      expect(tx.paymentMethod.updateMany).toHaveBeenCalledWith({
        where: { id: operation.id, spaceId: SPACE, deletedAt: null },
        data: expect.objectContaining({ archivedAt }) as object,
      });
    });

    it('takes an expense paid with one of the space and refuses any other', async () => {
      const paidWithId = randomUUID();
      tx.paymentMethod.findFirst.mockResolvedValue({ id: paidWithId });
      expect(
        await push([putExpense(randomUUID(), { paidWithId })]),
      ).toMatchObject([{ status: 'applied' }]);
      expect(tx.paymentMethod.findFirst).toHaveBeenCalledWith({
        where: { id: paidWithId, spaceId: SPACE, deletedAt: null },
        select: { id: true },
      });

      tx.paymentMethod.findFirst.mockResolvedValue(null);
      expect(
        await push([putExpense(randomUUID(), { paidWithId })]),
      ).toMatchObject([
        { status: 'rejected', reason: PAYMENT_METHOD_NOT_FOUND },
      ]);
      expect(tx.expense.createMany).toHaveBeenCalledTimes(1);
    });
  });

  it('locks the space before it looks for a category with the same name', async () => {
    tx.category.findFirst.mockResolvedValue(null);
    await push([putCategory(randomUUID())]);
    expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.category.findMany.mock.invocationCallOrder[0],
    );
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('takes a name that only looks like another as free', async () => {
    tx.category.findFirst.mockResolvedValue(null);
    tx.category.findMany.mockResolvedValue([{ name: 'Pets' }, { name: '%' }]);
    const results = await push([
      putCategory(randomUUID(), { name: 'Pet_' }),
      putCategory(randomUUID(), { name: 'Pet' }),
    ]);
    expect(results.map((result) => result.status)).toEqual([
      'applied',
      'applied',
    ]);
  });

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
    const goalId = randomUUID();
    const contributionId = randomUUID();
    tx.goal.findMany.mockResolvedValue([
      {
        id: goalId,
        spaceId: SPACE,
        name: 'Reserva',
        fixedCents: 50000,
        percentBps: 1000,
        startMonth: DECEMBER,
        endMonth: new Date('2027-02-01T00:00:00.000Z'),
        deletedAt: null,
        changeSeq: 5,
      },
    ]);
    tx.goalContribution.findMany.mockResolvedValue([
      {
        id: contributionId,
        spaceId: SPACE,
        goalId,
        month: DECEMBER,
        amountCents: 20000,
        deletedAt: TOMBSTONE.deletedAt,
        changeSeq: 6,
      },
    ]);
    const objectiveId = randomUUID();
    const depositId = randomUUID();
    const openingId = randomUUID();
    tx.objective.findMany.mockResolvedValue([
      {
        id: objectiveId,
        spaceId: SPACE,
        name: 'Viagem',
        targetCents: 800000,
        featured: true,
        deletedAt: null,
        changeSeq: 5,
      },
    ]);
    tx.objectiveDeposit.findMany.mockResolvedValue([
      {
        id: depositId,
        spaceId: SPACE,
        objectiveId,
        month: DECEMBER,
        amountCents: 30000,
        deletedAt: TOMBSTONE.deletedAt,
        changeSeq: 6,
      },
    ]);
    tx.openingBalance.findMany.mockResolvedValue([
      {
        id: openingId,
        spaceId: SPACE,
        month: DECEMBER,
        amountCents: -5000,
        deletedAt: null,
        changeSeq: 7,
      },
    ]);
    const feed = await service.pull(USER, SPACE, 3);
    expect(feed.cursor).toBe(7);
    expect(feed.categories).toMatchObject([{ archived: false, deleted: true }]);
    expect(feed.incomes).toMatchObject([{ month: '2026-12', deleted: true }]);
    expect(feed.goals).toEqual([
      {
        id: goalId,
        name: 'Reserva',
        fixedCents: 50000,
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
        amountCents: 20000,
        deleted: true,
      },
    ]);
    expect(feed.objectives).toEqual([
      {
        id: objectiveId,
        name: 'Viagem',
        targetCents: 800000,
        featured: true,
        deleted: false,
      },
    ]);
    expect(feed.deposits).toEqual([
      {
        id: depositId,
        objectiveId,
        month: '2026-12',
        amountCents: 30000,
        deleted: true,
      },
    ]);
    expect(feed.openingBalances).toEqual([
      { id: openingId, month: '2026-12', amountCents: -5000, deleted: false },
    ]);
    for (const table of [
      tx.expense,
      tx.objective,
      tx.objectiveDeposit,
      tx.openingBalance,
    ]) {
      expect(table.findMany).toHaveBeenCalledWith({
        where: { spaceId: SPACE, changeSeq: { gt: 3 } },
        orderBy: { changeSeq: 'asc' },
      });
    }
  });
});
