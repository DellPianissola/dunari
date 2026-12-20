import { Injectable, Logger } from '@nestjs/common';
import { intEnv } from '../common/env';
import { dateToMonth, monthToDate } from '../common/month';
import { Prisma } from '../generated/prisma/client';
import { Db, keepOrUndo, type Tx } from '../prisma/db';
import { nextChangeSeq } from '../spaces/spaces.service';
import {
  type ChangeOperation,
  type ExpenseFields,
  type IncomeFields,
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

export interface ChangeFeed {
  cursor: number;
  categories: CategoryView[];
  expenses: ExpenseView[];
  incomes: IncomeView[];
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

interface RowKey {
  id: string;
  spaceId: string;
}

interface Written {
  count: number;
}

type Stamped<Row> = Row & { changeSeq: number };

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

const live = (key: RowKey) => ({ ...key, deletedAt: null });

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
    }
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
  ): Promise<string | null> {
    const before = await table.find(key);
    if (before?.deletedAt) return null;

    const data = { ...row, changeSeq: await nextChangeSeq(tx, key.spaceId) };
    const update = () => table.update(key, data);
    const create = () => table.create({ ...data, ...key });
    for (const write of before ? [update, create] : [create, update]) {
      if ((await write()).count > 0) return null;
    }
    return (await table.find(key))?.deletedAt ? null : ID_TAKEN;
  }

  private async remove<Row>(
    tx: Tx,
    table: SyncedTable<Row>,
    key: RowKey,
  ): Promise<null> {
    const row = await table.find(key);
    if (row && !row.deletedAt) {
      await table.update(key, {
        deletedAt: new Date(),
        changeSeq: await nextChangeSeq(tx, key.spaceId),
      });
    }
    return null;
  }
}
