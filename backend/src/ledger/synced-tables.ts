import type { Tx } from '../prisma/db';
import type {
  BudgetFields,
  CategoryFields,
  ContributionFields,
  DepositFields,
  ExpenseFields,
  GoalFields,
  IncomeFields,
  ObjectiveFields,
  OpeningBalanceFields,
  PaymentMethodFields,
} from './domain/operations';

export interface RowKey {
  id: string;
  spaceId: string;
}

interface Written {
  count: number;
}

type Stamped<Row> = Row & { changeSeq: number };

export type Tombstone = Stamped<{ deletedAt: Date }>;

export interface SyncedTable<Row> {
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

type BudgetRow = Omit<BudgetFields, 'startMonth' | 'endMonth'> & {
  startMonth: Date;
  endMonth: Date | null;
};

type ContributionRow = Omit<ContributionFields, 'month'> & { month: Date };

type DepositRow = Omit<DepositFields, 'month'> & { month: Date };

type OpeningBalanceRow = Omit<OpeningBalanceFields, 'month'> & { month: Date };

export type Archivable<Fields> = Omit<Fields, 'archived'> & {
  archivedAt: Date | null;
};

type CategoryRow = Archivable<CategoryFields>;

type PaymentMethodRow = Archivable<PaymentMethodFields>;

export interface ArchivableTable<Row> extends SyncedTable<Row> {
  archivedAt(key: RowKey): Promise<Date | null>;
  activeNamesBut(key: RowKey): Promise<string[]>;
}

const LIFE = { deletedAt: true, archivedAt: true } as const;

interface ArchivableModel<Row> {
  findFirst(args: {
    where: RowKey;
    select: typeof LIFE;
  }): Promise<{ deletedAt: Date | null; archivedAt: Date | null } | null>;
  findMany(args: {
    where: {
      spaceId: string;
      id: { not: string };
      deletedAt: null;
      archivedAt: null;
    };
    select: { name: true };
  }): Promise<{ name: string }[]>;
  updateMany(args: {
    where: RowKey & { deletedAt: null };
    data: Stamped<Row | { deletedAt: Date }>;
  }): Promise<Written>;
  aggregate(args: {
    where: { spaceId: string };
    _max: { position: true };
  }): Promise<{ _max: { position: number | null } }>;
  createMany(args: {
    data: (Stamped<Row> & RowKey & { position: number })[];
    skipDuplicates: true;
  }): Promise<Written>;
}

const live = (key: RowKey) => ({ ...key, deletedAt: null });

export const goals = (tx: Tx): SyncedTable<GoalRow> => ({
  find: (where) => tx.goal.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) => tx.goal.updateMany({ where: live(key), data }),
  create: (row) => tx.goal.createMany({ data: [row], skipDuplicates: true }),
});

export const contributions = (tx: Tx): SyncedTable<ContributionRow> => ({
  find: (where) =>
    tx.goalContribution.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) =>
    tx.goalContribution.updateMany({ where: live(key), data }),
  create: (row) =>
    tx.goalContribution.createMany({ data: [row], skipDuplicates: true }),
});

export const budgets = (tx: Tx): SyncedTable<BudgetRow> => ({
  find: (where) => tx.budget.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) => tx.budget.updateMany({ where: live(key), data }),
  create: (row) => tx.budget.createMany({ data: [row], skipDuplicates: true }),
});

export const objectives = (tx: Tx): SyncedTable<ObjectiveFields> => ({
  find: (where) =>
    tx.objective.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) => tx.objective.updateMany({ where: live(key), data }),
  create: (row) =>
    tx.objective.createMany({ data: [row], skipDuplicates: true }),
});

export const deposits = (tx: Tx): SyncedTable<DepositRow> => ({
  find: (where) =>
    tx.objectiveDeposit.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) =>
    tx.objectiveDeposit.updateMany({ where: live(key), data }),
  create: (row) =>
    tx.objectiveDeposit.createMany({ data: [row], skipDuplicates: true }),
});

export const openingBalances = (tx: Tx): SyncedTable<OpeningBalanceRow> => ({
  find: (where) =>
    tx.openingBalance.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) =>
    tx.openingBalance.updateMany({ where: live(key), data }),
  create: (row) =>
    tx.openingBalance.createMany({ data: [row], skipDuplicates: true }),
});

const archivable = <Row>(model: ArchivableModel<Row>): ArchivableTable<Row> => {
  const find = (where: RowKey) => model.findFirst({ where, select: LIFE });
  return {
    find,
    update: (key, data) => model.updateMany({ where: live(key), data }),
    create: async (row) => {
      const last = await model.aggregate({
        where: { spaceId: row.spaceId },
        _max: { position: true },
      });
      return model.createMany({
        data: [{ ...row, position: (last._max.position ?? -1) + 1 }],
        skipDuplicates: true,
      });
    },
    archivedAt: async (key) => (await find(key))?.archivedAt ?? null,
    activeNamesBut: async ({ spaceId, id }) => {
      const others = await model.findMany({
        where: { spaceId, id: { not: id }, deletedAt: null, archivedAt: null },
        select: { name: true },
      });
      return others.map(({ name }) => name);
    },
  };
};

export const categories = (tx: Tx): ArchivableTable<CategoryRow> =>
  archivable<CategoryRow>(tx.category);

export const paymentMethods = (tx: Tx): ArchivableTable<PaymentMethodRow> =>
  archivable<PaymentMethodRow>(tx.paymentMethod);

export const expenses = (tx: Tx): SyncedTable<ExpenseRow> => ({
  find: (where) => tx.expense.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) => tx.expense.updateMany({ where: live(key), data }),
  create: (row) => tx.expense.createMany({ data: [row], skipDuplicates: true }),
});

export const incomes = (tx: Tx): SyncedTable<IncomeRow> => ({
  find: (where) => tx.income.findFirst({ where, select: { deletedAt: true } }),
  update: (key, data) => tx.income.updateMany({ where: live(key), data }),
  create: (row) => tx.income.createMany({ data: [row], skipDuplicates: true }),
});
