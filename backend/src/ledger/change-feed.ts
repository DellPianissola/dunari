import { dateToMonth } from '../common/month';
import type { Tx } from '../prisma/db';
import type {
  BudgetFields,
  ContributionFields,
  DepositFields,
  ExpenseFields,
  GoalFields,
  IncomeFields,
  ObjectiveFields,
  OpeningBalanceFields,
  PaymentMethodFields,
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

export interface PaymentMethodView extends PaymentMethodFields {
  id: string;
  position: number;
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

export interface BudgetView extends BudgetFields {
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
  paymentMethods: PaymentMethodView[];
  expenses: ExpenseView[];
  incomes: IncomeView[];
  goals: GoalView[];
  contributions: ContributionView[];
  budgets: BudgetView[];
  objectives: ObjectiveView[];
  deposits: DepositView[];
  openingBalances: OpeningBalanceView[];
}

export async function readFeed(
  tx: Tx,
  spaceId: string,
  since: number,
  cursor: number,
): Promise<ChangeFeed> {
  const changed = { spaceId, changeSeq: { gt: since } };
  const order = { orderBy: { changeSeq: 'asc' as const } };
  const categories = await tx.category.findMany({
    where: changed,
    ...order,
  });
  const paymentMethods = await tx.paymentMethod.findMany({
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
  const budgets = await tx.budget.findMany({ where: changed, ...order });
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
    cursor,
    categories: categories.map((category) => ({
      id: category.id,
      name: category.name,
      color: category.color,
      icon: category.icon,
      position: category.position,
      archived: category.archivedAt !== null,
      deleted: category.deletedAt !== null,
    })),
    paymentMethods: paymentMethods.map((method) => ({
      id: method.id,
      name: method.name,
      color: method.color,
      ownerId: method.ownerId,
      closingDay: method.closingDay,
      position: method.position,
      archived: method.archivedAt !== null,
      deleted: method.deletedAt !== null,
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
      paidWithId: expense.paidWithId,
      afterClosing: expense.afterClosing,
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
    budgets: budgets.map((budget) => ({
      id: budget.id,
      categoryId: budget.categoryId,
      fixedCents: budget.fixedCents,
      percentBps: budget.percentBps,
      startMonth: dateToMonth(budget.startMonth),
      endMonth: budget.endMonth ? dateToMonth(budget.endMonth) : null,
      deleted: budget.deletedAt !== null,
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
}
