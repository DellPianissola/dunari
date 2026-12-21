import { Injectable, Logger } from '@nestjs/common';
import { intEnv } from '../common/env';
import { dateToMonth, monthToDate } from '../common/month';
import { sameName } from '../common/text';
import { Prisma } from '../generated/prisma/client';
import { Db, keepOrUndo, type Tx } from '../prisma/db';
import { nextChangeSeq } from '../spaces/spaces.service';
import {
  type CategoryFields,
  type ChangeOperation,
  type ContributionFields,
  type DepositFields,
  type ExpenseFields,
  type GoalFields,
  goalCoversMonth,
  type IncomeFields,
  type ObjectiveFields,
  type OpeningBalanceFields,
  parseOperation,
} from './domain/operations';

export interface CategoryView {
  id: string;
  name: string;
  color: string;
  icon: string;
  position: number;
  archived: boolean;
  deleted: boolean;
}

export interface ExpenseView extends ExpenseFields {
  id: string;
  deleted: boolean;
}

export interface IncomeView extends IncomeFields {
  id: string;
  deleted: boolean;
}

export interface GoalView extends GoalFields {
  id: string;
  deleted: boolean;
}

export interface ContributionView extends ContributionFields {
  id: string;
  deleted: boolean;
}

export interface ObjectiveView extends ObjectiveFields {
  id: string;
  deleted: boolean;
}

export interface DepositView extends DepositFields {
  id: string;
  deleted: boolean;
}

export interface OpeningBalanceView extends OpeningBalanceFields {
  id: string;
  deleted: boolean;
}

export interface ChangeFeed {
  cursor: number;
  categories: CategoryView[];
  expenses: ExpenseView[];
  incomes: IncomeView[];
  goals: GoalView[];
  contributions: ContributionView[];
  objectives: ObjectiveView[];
  deposits: DepositView[];
  openingBalances: OpeningBalanceView[];
}

export interface OperationResult {
  opId: string;
  id: string;
  status: 'applied' | 'rejected';
  reason?: string;
}

export interface PushChangesResult {
  results: OperationResult[];
}

export const ID_TAKEN = 'Este identificador já está em uso.';
export const NOT_APPLIED = 'Não foi possível aplicar esta operação.';
export const CATEGORY_NOT_FOUND = 'Categoria não encontrada.';
export const NOT_A_MEMBER = 'Essa pessoa não participa deste espaço.';
export const GOAL_NOT_FOUND = 'Meta não encontrada.';
export const CATEGORY_NAME_TAKEN = 'Já existe uma categoria com esse nome.';
export const CATEGORY_LAST_ACTIVE =
  'O espaço precisa de ao menos uma categoria ativa.';
export const CONTRIBUTION_OUTSIDE_GOAL = 'A meta não vale neste mês.';
export const OBJECTIVE_NOT_FOUND = 'Objetivo não encontrado.';

interface RowKey {
  id: string;
  spaceId: string;
}

interface Written {
  count: number;
}

type Stamped<Row> = Row & { changeSeq: number };

type Tombstone = Stamped<{ deletedAt: Date }>;

interface UnderSpaceLock {
  refusal?: () => Promise<string | null>;
  afterWrite?: (changeSeq: number) => Promise<unknown>;
}

interface SyncedTable<Row> {
  find(key: RowKey): Promise<{ deletedAt: Date | null } | null>;
  update(
    key: RowKey,
    data: Stamped<Row | { deletedAt: Date }>,
  ): Promise<Written>;
  create(row: Stamped<Row> & RowKey): Promise<Written>;
}

type ExpenseRow = Omit<ExpenseFields, 'startMonth' | 'endMonth'> & {
  startMonth: Date;
  endMonth: Date | null;
};

type IncomeRow = Omit<IncomeFields, 'month'> & { month: Date };

type GoalRow = Omit<GoalFields, 'startMonth' | 'endMonth'> & {
  startMonth: Date;
  endMonth: Date | null;
};

type ContributionRow = Omit<ContributionFields, 'month'> & { month: Date };

type DepositRow = Omit<DepositFields, 'month'> & { month: Date };

type OpeningBalanceRow = Omit<OpeningBalanceFields, 'month'> & { month: Date };

type CategoryRow = Omit<CategoryFields, 'archived'> & {
  archivedAt: Date | null;
};

const live = (key: RowKey) => ({ ...key, deletedAt: null });

const goals = (tx: Tx): SyncedTable<GoalRow> => ({
  find: (where) => tx.goal.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) => tx.goal.updateMany({ where: live(key), data }),
  create: (row) => tx.goal.createMany({ data: [row], skipDuplicates: true }),
});

const contributions = (tx: Tx): SyncedTable<ContributionRow> => ({
  find: (where) =>
    tx.goalContribution.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) =>
    tx.goalContribution.updateMany({ where: live(key), data }),
  create: (row) =>
    tx.goalContribution.createMany({ data: [row], skipDuplicates: true }),
});

const objectives = (tx: Tx): SyncedTable<ObjectiveFields> => ({
  find: (where) =>
    tx.objective.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) => tx.objective.updateMany({ where: live(key), data }),
  create: (row) =>
    tx.objective.createMany({ data: [row], skipDuplicates: true }),
});

const deposits = (tx: Tx): SyncedTable<DepositRow> => ({
  find: (where) =>
    tx.objectiveDeposit.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) =>
    tx.objectiveDeposit.updateMany({ where: live(key), data }),
  create: (row) =>
    tx.objectiveDeposit.createMany({ data: [row], skipDuplicates: true }),
});

const openingBalances = (tx: Tx): SyncedTable<OpeningBalanceRow> => ({
  find: (where) =>
    tx.openingBalance.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) =>
    tx.openingBalance.updateMany({ where: live(key), data }),
  create: (row) =>
    tx.openingBalance.createMany({ data: [row], skipDuplicates: true }),
});

const categories = (tx: Tx): SyncedTable<CategoryRow> => ({
  find: (where) =>
    tx.category.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) => tx.category.updateMany({ where: live(key), data }),
  create: async (row) => {
    const last = await tx.category.aggregate({
      where: { spaceId: row.spaceId },
      _max: { position: true },
    });
    return tx.category.createMany({
      data: [{ ...row, position: (last._max.position ?? -1) + 1 }],
      skipDuplicates: true,
    });
  },
});

const expenses = (tx: Tx): SyncedTable<ExpenseRow> => ({
  find: (where) => tx.expense.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) => tx.expense.updateMany({ where: live(key), data }),
  create: (row) => tx.expense.createMany({ data: [row], skipDuplicates: true }),
});

const incomes = (tx: Tx): SyncedTable<IncomeRow> => ({
  find: (where) => tx.income.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) => tx.income.updateMany({ where: live(key), data }),
  create: (row) => tx.income.createMany({ data: [row], skipDuplicates: true }),
});

function failureCode(error: unknown): string {
  return error instanceof Prisma.PrismaClientKnownRequestError
    ? error.code
    : 'unknown';
}

@Injectable()
export class ChangesService {
  private readonly logger = new Logger(ChangesService.name);
  private readonly pushTimeoutMs = intEnv('CHANGES_PUSH_TIMEOUT_MS', 30000);

  constructor(private readonly db: Db) {}

  pull(userId: string, spaceId: string, since: number): Promise<ChangeFeed> {
    return this.db.asUser(userId, async (tx) => {
      const changed = { spaceId, changeSeq: { gt: since } };
      const order = { orderBy: { changeSeq: 'asc' as const } };
      const space = await tx.space.findUniqueOrThrow({
        where: { id: spaceId },
        select: { changeSeq: true },
      });
      const categories = await tx.category.findMany({
        where: changed,
        ...order,
      });
      const expenses = await tx.expense.findMany({ where: changed, ...order });
      const incomes = await tx.income.findMany({ where: changed, ...order });
      const goals = await tx.goal.findMany({ where: changed, ...order });
      const contributions = await tx.goalContribution.findMany({
        where: changed,
        ...order,
      });
      const objectives = await tx.objective.findMany({
        where: changed,
        ...order,
      });
      const deposits = await tx.objectiveDeposit.findMany({
        where: changed,
        ...order,
      });
      const openingBalances = await tx.openingBalance.findMany({
        where: changed,
        ...order,
      });
      return {
        cursor: space.changeSeq,
        categories: categories.map((category) => ({
          id: category.id,
          name: category.name,
          color: category.color,
          icon: category.icon,
          position: category.position,
          archived: category.archivedAt !== null,
          deleted: category.deletedAt !== null,
        })),
        expenses: expenses.map((expense) => ({
          id: expense.id,
          name: expense.name,
          categoryId: expense.categoryId,
          spentById: expense.spentById,
          startMonth: dateToMonth(expense.startMonth),
          day: expense.day,
          kind: expense.kind,
          totalCents: expense.totalCents,
          installments: expense.installments,
          firstInstallment: expense.firstInstallment,
          endMonth: expense.endMonth ? dateToMonth(expense.endMonth) : null,
          deleted: expense.deletedAt !== null,
        })),
        incomes: incomes.map((income) => ({
          id: income.id,
          name: income.name,
          month: dateToMonth(income.month),
          amountCents: income.amountCents,
          memberId: income.memberId,
          deleted: income.deletedAt !== null,
        })),
        goals: goals.map((goal) => ({
          id: goal.id,
          name: goal.name,
          fixedCents: goal.fixedCents,
          percentBps: goal.percentBps,
          startMonth: dateToMonth(goal.startMonth),
          endMonth: goal.endMonth ? dateToMonth(goal.endMonth) : null,
          deleted: goal.deletedAt !== null,
        })),
        contributions: contributions.map((contribution) => ({
          id: contribution.id,
          goalId: contribution.goalId,
          month: dateToMonth(contribution.month),
          amountCents: contribution.amountCents,
          deleted: contribution.deletedAt !== null,
        })),
        objectives: objectives.map((objective) => ({
          id: objective.id,
          name: objective.name,
          targetCents: objective.targetCents,
          featured: objective.featured,
          deleted: objective.deletedAt !== null,
        })),
        deposits: deposits.map((deposit) => ({
          id: deposit.id,
          objectiveId: deposit.objectiveId,
          month: dateToMonth(deposit.month),
          amountCents: deposit.amountCents,
          deleted: deposit.deletedAt !== null,
        })),
        openingBalances: openingBalances.map((opening) => ({
          id: opening.id,
          month: dateToMonth(opening.month),
          amountCents: opening.amountCents,
          deleted: opening.deletedAt !== null,
        })),
      };
    });
  }

  push(
    userId: string,
    spaceId: string,
    operations: unknown[],
  ): Promise<PushChangesResult> {
    return this.db.asUser(
      userId,
      async (tx) => {
        const results: OperationResult[] = [];
        for (const raw of operations) {
          const parsed = parseOperation(raw);
          const { opId, id } = parsed.ok ? parsed.operation : parsed;
          const reason = parsed.ok
            ? await this.applyOrUndo(tx, spaceId, parsed.operation)
            : parsed.reason;
          results.push(
            reason
              ? { opId, id, status: 'rejected', reason }
              : { opId, id, status: 'applied' },
          );
        }
        return { results };
      },
      { timeout: this.pushTimeoutMs },
    );
  }

  private applyOrUndo(
    tx: Tx,
    spaceId: string,
    operation: ChangeOperation,
  ): Promise<string | null> {
    return keepOrUndo(
      tx,
      () => this.apply(tx, spaceId, operation),
      (reason) => reason === null,
      (error) => {
        this.logger.warn(
          `${operation.type} refused by the database (${failureCode(error)})`,
        );
        return NOT_APPLIED;
      },
    );
  }

  private async apply(
    tx: Tx,
    spaceId: string,
    operation: ChangeOperation,
  ): Promise<string | null> {
    const first = await tx.appliedOperation.createMany({
      data: [{ spaceId, opId: operation.opId }],
      skipDuplicates: true,
    });
    if (first.count === 0) return null;

    const key = { id: operation.id, spaceId };
    switch (operation.type) {
      case 'expense.put':
        return this.putExpense(tx, key, operation.data);
      case 'income.put':
        return this.putIncome(tx, key, operation.data);
      case 'expense.delete':
        return this.remove(tx, expenses(tx), key);
      case 'income.delete':
        return this.remove(tx, incomes(tx), key);
      case 'category.put':
        return this.putCategory(tx, key, operation.data);
      case 'goal.put':
        return this.put(tx, goals(tx), key, {
          ...operation.data,
          startMonth: monthToDate(operation.data.startMonth),
          endMonth: operation.data.endMonth
            ? monthToDate(operation.data.endMonth)
            : null,
        });
      case 'goal.delete':
        return this.removeGoal(tx, key);
      case 'contribution.put':
        return this.putContribution(tx, key, operation.data);
      case 'contribution.delete':
        return this.remove(tx, contributions(tx), key);
      case 'objective.put':
        return this.putObjective(tx, key, operation.data);
      case 'objective.delete':
        return this.removeObjective(tx, key);
      case 'deposit.put':
        return this.putDeposit(tx, key, operation.data);
      case 'deposit.delete':
        return this.remove(tx, deposits(tx), key);
      case 'opening.put':
        return this.putOpeningBalance(tx, key, operation.data);
      case 'opening.delete':
        return this.remove(tx, openingBalances(tx), key);
    }
  }

  private async putCategory(
    tx: Tx,
    key: RowKey,
    { archived, ...fields }: CategoryFields,
  ): Promise<string | null> {
    const current = archived
      ? await tx.category.findFirst({
          where: key,
          select: { archivedAt: true },
        })
      : null;
    const row = {
      ...fields,
      archivedAt: archived ? (current?.archivedAt ?? new Date()) : null,
    };
    return this.put(tx, categories(tx), key, row, {
      refusal: async () => {
        const others = await tx.category.findMany({
          where: {
            spaceId: key.spaceId,
            id: { not: key.id },
            deletedAt: null,
            archivedAt: null,
          },
          select: { name: true },
        });
        if (archived) return others.length > 0 ? null : CATEGORY_LAST_ACTIVE;
        return others.some((other) => sameName(other.name, fields.name))
          ? CATEGORY_NAME_TAKEN
          : null;
      },
    });
  }

  private putContribution(
    tx: Tx,
    key: RowKey,
    fields: ContributionFields,
  ): Promise<string | null> {
    const { spaceId } = key;
    const month = monthToDate(fields.month);
    return this.put(
      tx,
      contributions(tx),
      key,
      { ...fields, month },
      {
        refusal: async () => {
          const goal = await tx.goal.findFirst({
            where: { id: fields.goalId, spaceId, deletedAt: null },
            select: { startMonth: true, endMonth: true },
          });
          if (!goal) return GOAL_NOT_FOUND;
          const window = {
            startMonth: dateToMonth(goal.startMonth),
            endMonth: goal.endMonth ? dateToMonth(goal.endMonth) : null,
          };
          return goalCoversMonth(window, fields.month)
            ? null
            : CONTRIBUTION_OUTSIDE_GOAL;
        },
        afterWrite: (changeSeq) =>
          tx.goalContribution.updateMany({
            where: {
              spaceId,
              goalId: fields.goalId,
              month,
              id: { not: key.id },
              deletedAt: null,
            },
            data: { deletedAt: new Date(), changeSeq },
          }),
      },
    );
  }

  private removeGoal(tx: Tx, key: RowKey): Promise<null> {
    return this.remove(tx, goals(tx), key, (tombstone) =>
      tx.goalContribution.updateMany({
        where: { goalId: key.id, spaceId: key.spaceId, deletedAt: null },
        data: tombstone,
      }),
    );
  }

  private putObjective(
    tx: Tx,
    key: RowKey,
    fields: ObjectiveFields,
  ): Promise<string | null> {
    if (!fields.featured) return this.put(tx, objectives(tx), key, fields);
    return this.put(tx, objectives(tx), key, fields, {
      afterWrite: (changeSeq) =>
        tx.objective.updateMany({
          where: {
            spaceId: key.spaceId,
            id: { not: key.id },
            featured: true,
            deletedAt: null,
          },
          data: { featured: false, changeSeq },
        }),
    });
  }

  private removeObjective(tx: Tx, key: RowKey): Promise<null> {
    return this.remove(tx, objectives(tx), key, (tombstone) =>
      tx.objectiveDeposit.updateMany({
        where: { objectiveId: key.id, spaceId: key.spaceId, deletedAt: null },
        data: tombstone,
      }),
    );
  }

  private putDeposit(
    tx: Tx,
    key: RowKey,
    fields: DepositFields,
  ): Promise<string | null> {
    return this.put(
      tx,
      deposits(tx),
      key,
      { ...fields, month: monthToDate(fields.month) },
      {
        refusal: async () => {
          const objective = await tx.objective.findFirst({
            where: {
              id: fields.objectiveId,
              spaceId: key.spaceId,
              deletedAt: null,
            },
            select: { id: true },
          });
          return objective ? null : OBJECTIVE_NOT_FOUND;
        },
      },
    );
  }

  private putOpeningBalance(
    tx: Tx,
    key: RowKey,
    fields: OpeningBalanceFields,
  ): Promise<string | null> {
    return this.put(
      tx,
      openingBalances(tx),
      key,
      { ...fields, month: monthToDate(fields.month) },
      {
        afterWrite: (changeSeq) =>
          tx.openingBalance.updateMany({
            where: {
              spaceId: key.spaceId,
              id: { not: key.id },
              deletedAt: null,
            },
            data: { deletedAt: new Date(), changeSeq },
          }),
      },
    );
  }

  private async putExpense(
    tx: Tx,
    key: RowKey,
    fields: ExpenseFields,
  ): Promise<string | null> {
    const category = await tx.category.findFirst({
      where: { id: fields.categoryId, spaceId: key.spaceId, deletedAt: null },
      select: { id: true },
    });
    if (!category) return CATEGORY_NOT_FOUND;
    return (
      (await this.memberViolation(tx, key.spaceId, fields.spentById)) ??
      this.put(tx, expenses(tx), key, {
        ...fields,
        startMonth: monthToDate(fields.startMonth),
        endMonth: fields.endMonth ? monthToDate(fields.endMonth) : null,
      })
    );
  }

  private async putIncome(
    tx: Tx,
    key: RowKey,
    fields: IncomeFields,
  ): Promise<string | null> {
    return (
      (await this.memberViolation(tx, key.spaceId, fields.memberId)) ??
      this.put(tx, incomes(tx), key, {
        ...fields,
        month: monthToDate(fields.month),
      })
    );
  }

  private async memberViolation(
    tx: Tx,
    spaceId: string,
    userId: string | null,
  ): Promise<string | null> {
    if (userId === null) return null;
    const member = await tx.spaceMember.findFirst({
      where: { spaceId, userId },
      select: { userId: true },
    });
    return member ? null : NOT_A_MEMBER;
  }

  private async put<Row>(
    tx: Tx,
    table: SyncedTable<Row>,
    key: RowKey,
    row: Row,
    locked: UnderSpaceLock = {},
  ): Promise<string | null> {
    const before = await table.find(key);
    if (before?.deletedAt) return null;

    const changeSeq = await nextChangeSeq(tx, key.spaceId);
    const refusal = await locked.refusal?.();
    if (refusal) return refusal;

    const data = { ...row, changeSeq };
    const update = () => table.update(key, data);
    const create = () => table.create({ ...data, ...key });
    for (const write of before ? [update, create] : [create, update]) {
      if ((await write()).count > 0) {
        await locked.afterWrite?.(changeSeq);
        return null;
      }
    }
    return (await table.find(key))?.deletedAt ? null : ID_TAKEN;
  }

  private async remove<Row>(
    tx: Tx,
    table: SyncedTable<Row>,
    key: RowKey,
    buryAlong?: (tombstone: Tombstone) => Promise<unknown>,
  ): Promise<null> {
    const row = await table.find(key);
    if (row && !row.deletedAt) {
      const tombstone = {
        deletedAt: new Date(),
        changeSeq: await nextChangeSeq(tx, key.spaceId),
      };
      await buryAlong?.(tombstone);
      await table.update(key, tombstone);
    }
    return null;
  }
}
