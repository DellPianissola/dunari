import type {
  ExpenseFields,
  GoalFields,
  IncomeFields,
} from '@dunari/contracts/ledger';
import { LEDGER_LIMITS } from './limits';
import { addMonths, type YearMonth } from './month';
import type { SheetAmount, SheetExpense, SheetRead } from './sheetRead';
import { plainText } from './text';

export interface PlannedExpense {
  category: string;
  fields: Omit<ExpenseFields, 'categoryId'>;
}

export interface PlannedGoal {
  fields: GoalFields;
  done: { month: YearMonth; amountCents: number }[];
}

export interface ImportPlan {
  months: YearMonth[];
  expenses: PlannedExpense[];
  incomes: IncomeFields[];
  goals: PlannedGoal[];
  categories: string[];
  skipped: number;
}

function mostCommon(values: number[]): number {
  const counts = new Map<number, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
}

function oneOff(row: SheetExpense): PlannedExpense {
  const suffix = row.installment
    ? ` (${row.installment.current}/${row.installment.total})`
    : '';
  return {
    category: row.category,
    fields: {
      name:
        row.name.slice(0, LEDGER_LIMITS.nameMaxLength - suffix.length) + suffix,
      spentById: null,
      startMonth: row.month,
      day: row.day,
      kind: 'ONE_OFF',
      totalCents: row.cents,
      installments: null,
      firstInstallment: null,
      paidWithId: null,
      afterClosing: false,
      endMonth: null,
    },
  };
}

function purchasesOf(group: SheetExpense[]): SheetExpense[][] {
  const perMonth = new Map<YearMonth, SheetExpense[]>();
  group.forEach((row) =>
    perMonth.set(row.month, [...(perMonth.get(row.month) ?? []), row]),
  );
  const purchases: SheetExpense[][] = [];
  for (const month of [...perMonth.keys()].sort()) {
    [...(perMonth.get(month) ?? [])]
      .sort((a, b) => a.cents - b.cents)
      .forEach((row, at) => {
        purchases[at] = [...(purchases[at] ?? []), row];
      });
  }
  return purchases;
}

function purchaseCents(rows: SheetExpense[], total: number): number {
  return rows.length === total
    ? rows.reduce((sum, row) => sum + row.cents, 0)
    : mostCommon(rows.map((row) => row.cents)) * total;
}

function installmentPlans(rows: SheetExpense[]): PlannedExpense[] {
  const { min, max } = LEDGER_LIMITS.installments;
  const groups = new Map<string, SheetExpense[]>();
  const planned: PlannedExpense[] = [];
  for (const row of rows) {
    const plan = row.installment;
    if (
      !plan ||
      plan.total < min ||
      plan.total > max ||
      plan.current < 1 ||
      plan.current > plan.total
    ) {
      planned.push(oneOff(row));
      continue;
    }
    const key = [
      plainText(row.name),
      plan.total,
      addMonths(row.month, -plan.current),
    ].join('|');
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }

  for (const purchase of [...groups.values()].flatMap(purchasesOf)) {
    const [first] = purchase;
    const total = first.installment?.total ?? min;
    const totalCents = purchaseCents(purchase, total);
    if (totalCents > LEDGER_LIMITS.maxCents) {
      planned.push(...purchase.map(oneOff));
      continue;
    }
    planned.push({
      category: first.category,
      fields: {
        name: first.name,
        spentById: null,
        startMonth: first.month,
        day: first.day,
        kind: 'INSTALLMENT',
        totalCents,
        installments: total,
        firstInstallment: first.installment?.current ?? 1,
        paidWithId: null,
        afterClosing: false,
        endMonth: null,
      },
    });
  }
  return planned;
}

function goalPlans(read: SheetRead, today: YearMonth): PlannedGoal[] {
  const byName = new Map<string, SheetAmount[]>();
  for (const row of read.investments) {
    const key = plainText(row.name);
    byName.set(key, [...(byName.get(key) ?? []), row]);
  }
  const lastMonth = read.months.at(-1);
  const goals: PlannedGoal[] = [];
  for (const rows of byName.values()) {
    const perMonth = new Map<YearMonth, number>();
    rows.forEach((row) =>
      perMonth.set(row.month, (perMonth.get(row.month) ?? 0) + row.cents),
    );
    const months = [...perMonth.keys()].sort();
    let run: PlannedGoal | null = null;
    months.forEach((month, at) => {
      const cents = perMonth.get(month) ?? 0;
      const follows =
        run !== null &&
        run.fields.fixedCents === cents &&
        months[at - 1] === addMonths(month, -1);
      if (!follows || run === null) {
        run = {
          fields: {
            name: rows[0].name,
            fixedCents: cents,
            percentBps: 0,
            startMonth: month,
            endMonth: month,
          },
          done: [],
        };
        goals.push(run);
      }
      const stillRunning = month === lastMonth && month >= today;
      run.fields.endMonth = stillRunning ? null : month;
      if (month <= today) run.done.push({ month, amountCents: cents });
    });
  }
  return goals;
}

export function planImport(read: SheetRead, today: YearMonth): ImportPlan {
  const planned = [
    ...read.expenses.filter((row) => row.source !== 'card').map(oneOff),
    ...installmentPlans(read.expenses.filter((row) => row.source === 'card')),
  ];
  const usage = new Map<string, { name: string; count: number }>();
  for (const { category } of planned) {
    const key = plainText(category);
    const known = usage.get(key) ?? { name: category, count: 0 };
    usage.set(key, { ...known, count: known.count + 1 });
  }
  return {
    months: read.months,
    expenses: planned.map((expense) => ({
      ...expense,
      category:
        usage.get(plainText(expense.category))?.name ?? expense.category,
    })),
    incomes: read.incomes.map((row) => ({
      name: row.name,
      month: row.month,
      amountCents: row.cents,
      memberId: null,
    })),
    goals: goalPlans(read, today),
    categories: [...usage.values()]
      .sort(
        (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'),
      )
      .map((item) => item.name),
    skipped: read.skipped,
  };
}
