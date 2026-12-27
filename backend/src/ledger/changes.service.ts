import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { intEnv } from '../common/env';
import { errorCode } from '../common/error-code';
import { dateToMonth, monthToDate } from '../common/month';
import { sameName } from '../common/text';
import { Db, keepOrUndo, type Tx } from '../prisma/db';
import { SPACE_NOT_FOUND } from '../spaces/space-member.guard';
import { nextChangeSeq } from '../spaces/spaces.service';
import {
  type BudgetFields,
  type CategoryFields,
  type ChangeOperation,
  type ContributionFields,
  type DepositFields,
  type ExpenseFields,
  goalCoversMonth,
  type IncomeFields,
  type ObjectiveFields,
  type OpeningBalanceFields,
  type PaymentMethodFields,
  addsShare,
  overShare,
  parseOperation,
  type Share,
  spansOverlap,
} from './domain/operations';
import { type ChangeFeed, readFeed } from './change-feed';
import {
  type Archivable,
  type ArchivableTable,
  budgets,
  categories,
  contributions,
  deposits,
  expenses,
  goals,
  incomes,
  objectives,
  openingBalances,
  paymentMethods,
  type RowKey,
  type SyncedTable,
  type Tombstone,
} from './synced-tables';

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
export const PAYMENT_METHOD_NOT_FOUND = 'Forma de pagamento não encontrada.';
export const PAYMENT_METHOD_NAME_TAKEN =
  'Já existe uma forma de pagamento com esse nome.';
export const CONTRIBUTION_OUTSIDE_GOAL = 'A meta não vale neste mês.';
export const BUDGET_OVERLAP = 'Essa categoria já tem limite nesses meses.';
export const SHARE_OVER =
  'As metas e os limites passam de 100% das entradas nesses meses.';
export const OBJECTIVE_NOT_FOUND = 'Objetivo não encontrado.';

const SHARE = { percentBps: true, startMonth: true, endMonth: true } as const;

interface StoredShare {
  percentBps: number;
  startMonth: Date;
  endMonth: Date | null;
}

const shareOf = (row: StoredShare): Share => ({
  percentBps: row.percentBps,
  startMonth: dateToMonth(row.startMonth),
  endMonth: row.endMonth ? dateToMonth(row.endMonth) : null,
});

interface ArchivableFields {
  name: string;
  archived: boolean;
}

interface ArchivableRefusals {
  nameTaken: string;
  lastActive?: string;
}

interface UnderSpaceLock {
  refusal?: () => Promise<string | null>;
  afterWrite?: (changeSeq: number) => Promise<unknown>;
}

@Injectable()
export class ChangesService {
  private readonly logger = new Logger(ChangesService.name);
  private readonly pushTimeoutMs = intEnv('CHANGES_PUSH_TIMEOUT_MS', 30000);

  constructor(private readonly db: Db) {}

  pull(userId: string, spaceId: string, since: number): Promise<ChangeFeed> {
    return this.db.asUser(userId, async (tx) => {
      const cursor = await this.cursorOf(tx, spaceId);
      return readFeed(tx, spaceId, since, cursor);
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
        await this.cursorOf(tx, spaceId);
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

  private async cursorOf(tx: Tx, spaceId: string): Promise<number> {
    const space = await tx.space.findUnique({
      where: { id: spaceId },
      select: { changeSeq: true },
    });
    if (!space) throw new NotFoundException(SPACE_NOT_FOUND);
    return space.changeSeq;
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
          `${operation.type} refused by the database (${errorCode(error)})`,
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
      case 'paymentMethod.put':
        return this.putPaymentMethod(tx, key, operation.data);
      case 'goal.put':
        return this.put(
          tx,
          goals(tx),
          key,
          {
            ...operation.data,
            startMonth: monthToDate(operation.data.startMonth),
            endMonth: operation.data.endMonth
              ? monthToDate(operation.data.endMonth)
              : null,
          },
          {
            refusal: async () =>
              this.shareRefusal(
                tx,
                key,
                operation.data,
                await tx.goal.findFirst({
                  where: { ...key, deletedAt: null },
                  select: SHARE,
                }),
              ),
          },
        );
      case 'goal.delete':
        return this.removeGoal(tx, key);
      case 'contribution.put':
        return this.putContribution(tx, key, operation.data);
      case 'contribution.delete':
        return this.remove(tx, contributions(tx), key);
      case 'budget.put':
        return this.putBudget(tx, key, operation.data);
      case 'budget.delete':
        return this.remove(tx, budgets(tx), key);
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

  private putCategory(
    tx: Tx,
    key: RowKey,
    fields: CategoryFields,
  ): Promise<string | null> {
    return this.putArchivable(tx, categories(tx), key, fields, {
      nameTaken: CATEGORY_NAME_TAKEN,
      lastActive: CATEGORY_LAST_ACTIVE,
    });
  }

  private async putPaymentMethod(
    tx: Tx,
    key: RowKey,
    fields: PaymentMethodFields,
  ): Promise<string | null> {
    return (
      (await this.memberViolation(tx, key.spaceId, fields.ownerId)) ??
      this.putArchivable(tx, paymentMethods(tx), key, fields, {
        nameTaken: PAYMENT_METHOD_NAME_TAKEN,
      })
    );
  }

  private async putArchivable<Fields extends ArchivableFields>(
    tx: Tx,
    table: ArchivableTable<Archivable<Fields>>,
    key: RowKey,
    { archived, ...fields }: Fields,
    { nameTaken, lastActive }: ArchivableRefusals,
  ): Promise<string | null> {
    const row = {
      ...fields,
      archivedAt: archived
        ? ((await table.archivedAt(key)) ?? new Date())
        : null,
    };
    return this.put(tx, table, key, row, {
      refusal: async () => {
        if (archived && !lastActive) return null;
        const others = await table.activeNamesBut(key);
        if (archived) return others.length > 0 ? null : (lastActive ?? null);
        return others.some((other) => sameName(other, fields.name))
          ? nameTaken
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

  private putBudget(
    tx: Tx,
    key: RowKey,
    fields: BudgetFields,
  ): Promise<string | null> {
    const { spaceId } = key;
    const { categoryId } = fields;
    return this.put(
      tx,
      budgets(tx),
      key,
      {
        ...fields,
        startMonth: monthToDate(fields.startMonth),
        endMonth: fields.endMonth ? monthToDate(fields.endMonth) : null,
      },
      {
        refusal: async () => {
          const category = await tx.category.findFirst({
            where: { id: categoryId, spaceId, deletedAt: null },
            select: { id: true },
          });
          if (!category) return CATEGORY_NOT_FOUND;
          const others = await tx.budget.findMany({
            where: {
              spaceId,
              categoryId,
              id: { not: key.id },
              deletedAt: null,
            },
            select: { startMonth: true, endMonth: true },
          });
          const crosses = others.some((other) =>
            spansOverlap(fields, {
              startMonth: dateToMonth(other.startMonth),
              endMonth: other.endMonth ? dateToMonth(other.endMonth) : null,
            }),
          );
          if (crosses) return BUDGET_OVERLAP;
          return this.shareRefusal(
            tx,
            key,
            fields,
            await tx.budget.findFirst({
              where: { ...key, deletedAt: null },
              select: SHARE,
            }),
          );
        },
      },
    );
  }

  private async shareRefusal(
    tx: Tx,
    { spaceId, id }: RowKey,
    fields: Share,
    previous: StoredShare | null,
  ): Promise<string | null> {
    if (!addsShare(fields, previous && shareOf(previous))) return null;
    const where = {
      spaceId,
      id: { not: id },
      deletedAt: null,
      percentBps: { gt: 0 },
    };
    const rows = [
      ...(await tx.goal.findMany({ where, select: SHARE })),
      ...(await tx.budget.findMany({ where, select: SHARE })),
    ];
    return overShare(fields, rows.map(shareOf)) ? SHARE_OVER : null;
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
    const paidWith =
      fields.paidWithId === null ||
      (await tx.paymentMethod.findFirst({
        where: {
          id: fields.paidWithId,
          spaceId: key.spaceId,
          deletedAt: null,
        },
        select: { id: true },
      }));
    if (!paidWith) return PAYMENT_METHOD_NOT_FOUND;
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
