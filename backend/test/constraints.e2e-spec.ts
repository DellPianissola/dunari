import { randomUUID } from 'node:crypto';
import goalLimits from '../../shared/goals.json';
import limits from '../../shared/ledger.json';
import methods from '../../shared/payment-methods.json';
import { monthToDate } from '../src/common/month';
import { registerUser, type TestUser } from './auth-helper';
import { createTestApp, type TestContext } from './e2e-app';
import {
  budgetFields,
  contributionFields,
  expenseFields,
  goalFields,
  incomeFields,
} from './ledger-fixtures';
import { firstCategoryId } from './ledger-helper';
import { withOwner } from './owner-db';

type ExpenseOver = Parameters<typeof expenseFields>[0];
type IncomeOver = Parameters<typeof incomeFields>[0];
type GoalOver = Parameters<typeof goalFields>[0];

const INSTALLMENT = { kind: 'INSTALLMENT', firstInstallment: 1 } as const;

describe('ledger constraints in the database', () => {
  let context: TestContext;
  let user: TestUser;
  let categoryId: string;

  const insertExpense = (over: ExpenseOver) => {
    const { startMonth, endMonth, ...fields } = expenseFields({
      categoryId,
      ...over,
    });
    return withOwner((owner) =>
      owner.expense.create({
        data: {
          ...fields,
          id: randomUUID(),
          spaceId: user.spaceId,
          startMonth: monthToDate(startMonth),
          endMonth: endMonth ? monthToDate(endMonth) : null,
          changeSeq: 1,
        },
      }),
    );
  };

  const insertMethod = (
    closingDay: number | null,
    ownerId: string | null = null,
  ) =>
    withOwner((owner) =>
      owner.paymentMethod.create({
        data: {
          id: randomUUID(),
          spaceId: user.spaceId,
          name: 'Nubank',
          color: 'plum',
          ownerId,
          closingDay,
          position: 9,
          changeSeq: 1,
        },
      }),
    );

  const insertIncome = (over: IncomeOver) => {
    const { month, ...fields } = incomeFields(over);
    return withOwner((owner) =>
      owner.income.create({
        data: {
          ...fields,
          id: randomUUID(),
          spaceId: user.spaceId,
          month: monthToDate(month),
          changeSeq: 1,
        },
      }),
    );
  };

  const insertGoal = (over: GoalOver = {}) => {
    const { startMonth, endMonth, ...fields } = goalFields(over);
    return withOwner((owner) =>
      owner.goal.create({
        data: {
          ...fields,
          id: randomUUID(),
          spaceId: user.spaceId,
          startMonth: monthToDate(startMonth),
          endMonth: endMonth ? monthToDate(endMonth) : null,
          changeSeq: 1,
        },
      }),
    );
  };

  const insertContribution = (goalId: string, amountCents: number) => {
    const { month, ...fields } = contributionFields({ goalId, amountCents });
    return withOwner((owner) =>
      owner.goalContribution.create({
        data: {
          ...fields,
          id: randomUUID(),
          spaceId: user.spaceId,
          month: monthToDate(month),
          changeSeq: 1,
        },
      }),
    );
  };

  const insertBudget = async (
    over: Parameters<typeof budgetFields>[0] = {},
  ) => {
    const { startMonth, endMonth, ...fields } = budgetFields({
      categoryId: await firstCategoryId(context.app, user),
      ...over,
    });
    return withOwner((owner) =>
      owner.budget.create({
        data: {
          ...fields,
          id: randomUUID(),
          spaceId: user.spaceId,
          startMonth: monthToDate(startMonth),
          endMonth: endMonth ? monthToDate(endMonth) : null,
          changeSeq: 1,
        },
      }),
    );
  };

  const insertObjective = (targetCents: number) =>
    withOwner((owner) =>
      owner.objective.create({
        data: {
          id: randomUUID(),
          spaceId: user.spaceId,
          name: 'Viagem',
          targetCents,
          changeSeq: 1,
        },
      }),
    );

  const insertDeposit = (objectiveId: string, amountCents: number) =>
    withOwner((owner) =>
      owner.objectiveDeposit.create({
        data: {
          id: randomUUID(),
          spaceId: user.spaceId,
          objectiveId,
          month: monthToDate('2026-12'),
          amountCents,
          changeSeq: 1,
        },
      }),
    );

  const insertOpening = (amountCents: number) =>
    withOwner((owner) =>
      owner.openingBalance.create({
        data: {
          id: randomUUID(),
          spaceId: user.spaceId,
          month: monthToDate('2026-12'),
          amountCents,
          changeSeq: 1,
        },
      }),
    );

  beforeAll(async () => {
    context = await createTestApp();
    user = await registerUser(context.app);
    categoryId = await firstCategoryId(context.app, user);
  });
  afterAll(() => context.app.close());

  it('accepts the edges of the shared limits', async () => {
    await insertExpense({ totalCents: limits.maxCents, day: limits.day.max });
    await insertExpense({
      ...INSTALLMENT,
      installments: limits.installments.max,
      firstInstallment: limits.installments.max,
      totalCents: limits.installments.max,
      spentById: user.id,
    });
    await insertIncome({ amountCents: 1, memberId: user.id });
  });

  it.each<[string, ExpenseOver]>([
    ['zero cents', { totalCents: 0 }],
    ['cents above the ceiling', { totalCents: limits.maxCents + 1 }],
    ['a day past the month', { day: limits.day.max + 1 }],
    [
      'too few installments',
      { ...INSTALLMENT, installments: limits.installments.min - 1 },
    ],
    [
      'too many installments',
      { ...INSTALLMENT, installments: limits.installments.max + 1 },
    ],
    ['an installment plan without a count', { ...INSTALLMENT }],
    [
      'an installment plan without a first one',
      { kind: 'INSTALLMENT', installments: 3 },
    ],
    [
      'a first installment past the last',
      { ...INSTALLMENT, installments: 3, firstInstallment: 4 },
    ],
    [
      'fewer cents than installments',
      { ...INSTALLMENT, installments: 12, totalCents: 11 },
    ],
    ['installments on a one-off', { installments: 3, firstInstallment: 1 }],
    ['a spender who is not a user', { spentById: randomUUID() }],
  ])('refuses an expense with %s', async (_, over) => {
    await expect(insertExpense(over)).rejects.toThrow();
  });

  it('accepts the edges of a goal and of what is put in it', async () => {
    await insertGoal({ fixedCents: limits.maxCents, percentBps: 0 });
    const goal = await insertGoal({
      fixedCents: 0,
      percentBps: goalLimits.maxPercentBps,
      endMonth: '2026-12',
    });
    await insertContribution(goal.id, 1);
    await insertContribution(goal.id, limits.maxCents);
  });

  it.each<[string, GoalOver]>([
    ['negative cents', { fixedCents: -1 }],
    ['cents above the ceiling', { fixedCents: limits.maxCents + 1 }],
    ['a share above the whole', { percentBps: goalLimits.maxPercentBps + 1 }],
    ['a negative share', { percentBps: -1 }],
    ['no target at all', { fixedCents: 0, percentBps: 0 }],
    ['an end before the start', { endMonth: '2026-11' }],
  ])('refuses a goal with %s', async (_, over) => {
    await expect(insertGoal(over)).rejects.toThrow();
  });

  it.each<[string, ExpenseOver]>([
    ['a payment method that does not exist', { paidWithId: randomUUID() }],
  ])('refuses an expense paid with %s', async (_, over) => {
    await expect(insertExpense(over)).rejects.toThrow();
  });

  it.each([0, methods.closingDay.max + 1])(
    'refuses a payment method that closes on day %p',
    async (closingDay) => {
      await expect(insertMethod(closingDay)).rejects.toThrow();
    },
  );

  it('accepts the edges of a closing day, and none', async () => {
    await insertMethod(null);
    await insertMethod(methods.closingDay.min);
    await insertMethod(methods.closingDay.max);
  });

  it('takes a member as the owner of a payment method, and nobody from another space', async () => {
    const outsider = await registerUser(context.app);
    await insertMethod(null, user.id);
    await expect(insertMethod(null, outsider.id)).rejects.toThrow();
  });

  it('accepts the edges of a limit', async () => {
    await insertBudget({ fixedCents: 1, endMonth: '2026-12' });
    await insertBudget({ fixedCents: limits.maxCents });
    await insertBudget({
      fixedCents: 0,
      percentBps: goalLimits.maxPercentBps,
    });
  });

  it.each<[string, Parameters<typeof budgetFields>[0]]>([
    ['no target at all', { fixedCents: 0 }],
    ['cents above the ceiling', { fixedCents: limits.maxCents + 1 }],
    ['a share above the whole', { percentBps: goalLimits.maxPercentBps + 1 }],
    ['an end before the start', { endMonth: '2026-11' }],
    ['a category that does not exist', { categoryId: randomUUID() }],
  ])('refuses a limit with %s', async (_, over) => {
    await expect(insertBudget(over)).rejects.toThrow();
  });

  it.each([0, limits.maxCents + 1])(
    'refuses %p cents put in a goal',
    async (amountCents) => {
      const goal = await insertGoal();
      await expect(insertContribution(goal.id, amountCents)).rejects.toThrow();
    },
  );

  it('refuses an amount put in a goal that does not exist', async () => {
    await expect(insertContribution(randomUUID(), 100)).rejects.toThrow();
  });

  it('accepts the edges of an objective, a deposit and an opening balance', async () => {
    await insertObjective(1);
    const objective = await insertObjective(limits.maxCents);
    await insertDeposit(objective.id, 1);
    await insertDeposit(objective.id, limits.maxCents);
    await insertOpening(-limits.maxCents);
    await insertOpening(0);
    await insertOpening(limits.maxCents);
  });

  it.each([0, limits.maxCents + 1])(
    'refuses an objective of %p cents and a deposit of as much',
    async (cents) => {
      const objective = await insertObjective(1);
      await expect(insertObjective(cents)).rejects.toThrow();
      await expect(insertDeposit(objective.id, cents)).rejects.toThrow();
    },
  );

  it('refuses a deposit for an objective that does not exist', async () => {
    await expect(insertDeposit(randomUUID(), 100)).rejects.toThrow();
  });

  it.each([limits.maxCents + 1, -limits.maxCents - 1])(
    'refuses an opening balance of %p cents',
    async (amountCents) => {
      await expect(insertOpening(amountCents)).rejects.toThrow();
    },
  );

  it.each<[string, IncomeOver]>([
    ['zero cents', { amountCents: 0 }],
    ['cents above the ceiling', { amountCents: limits.maxCents + 1 }],
    ['a member who is not a user', { memberId: randomUUID() }],
  ])('refuses an income with %s', async (_, over) => {
    await expect(insertIncome(over)).rejects.toThrow();
  });
});
