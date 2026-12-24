import { randomUUID } from 'node:crypto';
import { monthToDate } from '../common/month';
import type { ExpenseKind } from '../generated/prisma/client';
import type { Tx } from '../prisma/db';
import { SampleDataError } from './failure';

type Who = 0 | 1 | null;

interface SampleExpense {
  name: string;
  category: string;
  who: Who;
  month: number;
  day?: number;
  kind?: ExpenseKind;
  cents: number;
  installments?: number;
}

interface SampleIncome {
  name: string;
  who: 0 | 1;
  month: number;
  cents: number;
}

export interface SampleSpace {
  spaceId: string;
  members: [string, string?];
  categories: { id: string; name: string }[];
  changeSeq: number;
}

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);
const RESERVE = {
  name: 'Reserva de emergência',
  fixedCents: 80000,
  percentBps: 0,
};
const TRIP = {
  name: 'Viagem para o deserto',
  targetCents: 1200000,
  featured: true,
};
const TRIP_DEPOSIT_CENTS = 45000;

const FIXED: SampleExpense[] = [
  {
    name: 'Aluguel',
    category: 'Moradia',
    who: null,
    month: 1,
    day: 5,
    kind: 'RECURRING',
    cents: 217000,
  },
  {
    name: 'Condomínio',
    category: 'Moradia',
    who: null,
    month: 1,
    day: 10,
    kind: 'RECURRING',
    cents: 48000,
  },
  {
    name: 'Internet',
    category: 'Contas',
    who: 0,
    month: 1,
    day: 15,
    kind: 'RECURRING',
    cents: 11990,
  },
  {
    name: 'Energia',
    category: 'Contas',
    who: 1,
    month: 1,
    day: 18,
    kind: 'RECURRING',
    cents: 23840,
  },
  {
    name: 'Streaming',
    category: 'Assinaturas',
    who: 1,
    month: 1,
    day: 12,
    kind: 'RECURRING',
    cents: 5590,
  },
  {
    name: 'Academia',
    category: 'Saúde',
    who: 0,
    month: 3,
    day: 8,
    kind: 'RECURRING',
    cents: 12900,
  },
  {
    name: 'Sofá',
    category: 'Compras',
    who: null,
    month: 8,
    day: 20,
    kind: 'INSTALLMENT',
    cents: 389000,
    installments: 10,
  },
  {
    name: 'Notebook',
    category: 'Compras',
    who: 0,
    month: 10,
    day: 22,
    kind: 'INSTALLMENT',
    cents: 549900,
    installments: 12,
  },
  {
    name: 'Passagens',
    category: 'Lazer',
    who: null,
    month: 11,
    day: 25,
    kind: 'INSTALLMENT',
    cents: 264000,
    installments: 6,
  },
];

const VARIABLE: {
  name: string;
  category: string;
  who: Who;
  day: number;
  base: number;
}[] = [
  {
    name: 'Mercado do mês',
    category: 'Mercado',
    who: null,
    day: 3,
    base: 92000,
  },
  { name: 'Feira', category: 'Mercado', who: 1, day: 14, base: 21000 },
  { name: 'Combustível', category: 'Transporte', who: 0, day: 9, base: 38000 },
  {
    name: 'Aplicativo de transporte',
    category: 'Transporte',
    who: 1,
    day: 21,
    base: 16500,
  },
  {
    name: 'Jantar fora',
    category: 'Restaurantes',
    who: null,
    day: 16,
    base: 24800,
  },
  { name: 'Almoços', category: 'Restaurantes', who: 0, day: 27, base: 31200 },
  {
    name: 'Cinema e passeio',
    category: 'Lazer',
    who: null,
    day: 23,
    base: 14000,
  },
  { name: 'Farmácia', category: 'Saúde', who: 1, day: 11, base: 9800 },
];

const OCCASIONAL: SampleExpense[] = [
  {
    name: 'IPVA',
    category: 'Transporte',
    who: 0,
    month: 1,
    day: 20,
    cents: 184000,
  },
  {
    name: 'Material de trabalho',
    category: 'Compras',
    who: 1,
    month: 2,
    day: 6,
    cents: 67000,
  },
  {
    name: 'Dentista',
    category: 'Saúde',
    who: 1,
    month: 4,
    day: 17,
    cents: 96000,
  },
  {
    name: 'Conserto do carro',
    category: 'Transporte',
    who: 0,
    month: 5,
    day: 13,
    cents: 142000,
  },
  {
    name: 'Viagem de férias',
    category: 'Lazer',
    who: null,
    month: 7,
    day: 2,
    cents: 468000,
  },
  {
    name: 'Show',
    category: 'Lazer',
    who: null,
    month: 9,
    day: 19,
    cents: 52000,
  },
  {
    name: 'Presentes de fim de ano',
    category: 'Compras',
    who: null,
    month: 12,
    day: 15,
    cents: 93000,
  },
];

const EXTRA_INCOME: SampleIncome[] = [
  { name: 'Freela', who: 1, month: 3, cents: 180000 },
  { name: 'Bônus', who: 0, month: 6, cents: 420000 },
  { name: 'Freela', who: 1, month: 8, cents: 240000 },
  { name: 'Freela', who: 1, month: 10, cents: 150000 },
  { name: '13º salário', who: 0, month: 12, cents: 650000 },
  { name: '13º salário', who: 1, month: 12, cents: 540000 },
];

const SOLO_NAMES: Record<string, string> = {
  Salário: 'Aulas particulares',
  '13º salário': 'Bônus das aulas',
};

function wave(index: number, salt: number): number {
  return ((index * 37 + salt * 53) % 61) - 30;
}

function percentOf(cents: number, percent: number): number {
  const scaled = cents * percent + 50;
  return (scaled - (scaled % 100)) / 100;
}

function variableOf(month: number): SampleExpense[] {
  return VARIABLE.map(({ base, ...item }, salt) => ({
    ...item,
    month,
    cents: percentOf(base, 100 + wave(month, salt)),
  }));
}

function expensesOf(firstYear: boolean): SampleExpense[] {
  return [
    ...(firstYear ? FIXED : []),
    ...OCCASIONAL,
    ...MONTHS.flatMap(variableOf),
  ];
}

function incomesOfYear(solo: boolean): SampleIncome[] {
  const incomes: SampleIncome[] = [
    ...MONTHS.flatMap((month): SampleIncome[] => [
      { name: 'Salário', who: 0, month, cents: 650000 },
      { name: 'Salário', who: 1, month, cents: 540000 },
    ]),
    ...EXTRA_INCOME,
  ];
  if (!solo) return incomes;
  return incomes.map((income) =>
    income.who === 0
      ? income
      : { ...income, name: SOLO_NAMES[income.name] ?? income.name },
  );
}

const monthDate = (year: number, month: number) =>
  monthToDate(`${year}-${String(month).padStart(2, '0')}`);

export function sampleLedger(
  { spaceId, members: [first, second], categories, changeSeq }: SampleSpace,
  now: Date,
  years: number,
) {
  const thisYear = now.getUTCFullYear();
  const memberOf = (who: 0 | 1) => (who === 0 ? first : (second ?? first));
  const row = () => ({ id: randomUUID(), spaceId, changeSeq });
  const categoryId = (name: string) => {
    const found = categories.find((category) => category.name === name);
    if (!found)
      throw new SampleDataError(`Categoria do exemplo não existe: ${name}`);
    return found.id;
  };
  const calendar = Array.from({ length: years }, (_, index) => index);
  const pastMonths = MONTHS.slice(0, now.getUTCMonth() + 1);
  const goal = {
    ...row(),
    ...RESERVE,
    startMonth: monthDate(thisYear, 1),
  };
  const objective = { ...row(), ...TRIP };

  return {
    expenses: calendar.flatMap((offset) =>
      expensesOf(offset === 0).map((item) => ({
        ...row(),
        name: item.name,
        categoryId: categoryId(item.category),
        spentById: item.who === null ? null : memberOf(item.who),
        startMonth: monthDate(thisYear + offset, item.month),
        day: item.day ?? null,
        kind: item.kind ?? ('ONE_OFF' as const),
        totalCents: item.cents,
        installments: item.installments ?? null,
        firstInstallment: item.installments ? 1 : null,
      })),
    ),
    incomes: calendar.flatMap((offset) =>
      incomesOfYear(second === undefined).map((income) => ({
        ...row(),
        name: income.name,
        memberId: memberOf(income.who),
        amountCents: income.cents,
        month: monthDate(thisYear + offset, income.month),
      })),
    ),
    goal,
    contributions: pastMonths.map((month) => ({
      ...row(),
      goalId: goal.id,
      month: monthDate(thisYear, month),
      amountCents: RESERVE.fixedCents,
    })),
    objective,
    deposits: pastMonths.map((month) => ({
      ...row(),
      objectiveId: objective.id,
      month: monthDate(thisYear, month),
      amountCents: TRIP_DEPOSIT_CENTS,
    })),
  };
}

export async function writeSampleLedger(
  tx: Tx,
  ledger: ReturnType<typeof sampleLedger>,
): Promise<void> {
  await tx.expense.createMany({ data: ledger.expenses });
  await tx.income.createMany({ data: ledger.incomes });
  await tx.goal.create({ data: ledger.goal });
  await tx.goalContribution.createMany({ data: ledger.contributions });
  await tx.objective.create({ data: ledger.objective });
  await tx.objectiveDeposit.createMany({ data: ledger.deposits });
}
