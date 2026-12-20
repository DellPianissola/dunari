import { randomUUID } from 'node:crypto';
import { hash } from '@node-rs/argon2';
import { monthToDate } from '../src/common/month';
import type { ExpenseKind } from '../src/generated/prisma/client';
import { databaseClient } from '../src/prisma/database-client';
import { DEFAULT_CATEGORIES } from '../src/spaces/domain/default-categories';

export const DEV_PASSWORD = 'dunas2026';
export const DEV_ACCOUNTS = [
  { name: 'Paul Atreides', email: 'paul@dunari.test' },
  { name: 'Chani Kynes', email: 'chani@dunari.test' },
];
const SPACE_NAME = 'Nossas finanças';
const YEAR = new Date().getUTCFullYear();

type Who = 0 | 1 | null;

interface SeedExpense {
  name: string;
  category: string;
  who: Who;
  start: string;
  day?: number;
  kind?: ExpenseKind;
  cents: number;
  installments?: number;
  end?: string;
}

const month = (number: number) => `${YEAR}-${String(number).padStart(2, '0')}`;

const FIXED: SeedExpense[] = [
  {
    name: 'Aluguel',
    category: 'Moradia',
    who: null,
    start: month(1),
    day: 5,
    kind: 'RECURRING',
    cents: 217000,
  },
  {
    name: 'Condomínio',
    category: 'Moradia',
    who: null,
    start: month(1),
    day: 10,
    kind: 'RECURRING',
    cents: 48000,
  },
  {
    name: 'Internet',
    category: 'Contas',
    who: 0,
    start: month(1),
    day: 15,
    kind: 'RECURRING',
    cents: 11990,
  },
  {
    name: 'Energia',
    category: 'Contas',
    who: 1,
    start: month(1),
    day: 18,
    kind: 'RECURRING',
    cents: 23840,
  },
  {
    name: 'Streaming',
    category: 'Assinaturas',
    who: 1,
    start: month(1),
    day: 12,
    kind: 'RECURRING',
    cents: 5590,
  },
  {
    name: 'Academia',
    category: 'Saúde',
    who: 0,
    start: month(3),
    day: 8,
    kind: 'RECURRING',
    cents: 12900,
  },
  {
    name: 'Sofá',
    category: 'Compras',
    who: null,
    start: month(8),
    day: 20,
    kind: 'INSTALLMENT',
    cents: 389000,
    installments: 10,
  },
  {
    name: 'Notebook',
    category: 'Compras',
    who: 0,
    start: month(10),
    day: 22,
    kind: 'INSTALLMENT',
    cents: 549900,
    installments: 12,
  },
  {
    name: 'Passagens',
    category: 'Lazer',
    who: null,
    start: month(11),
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

const OCCASIONAL: SeedExpense[] = [
  {
    name: 'IPVA',
    category: 'Transporte',
    who: 0,
    start: month(1),
    day: 20,
    cents: 184000,
  },
  {
    name: 'Material de trabalho',
    category: 'Compras',
    who: 1,
    start: month(2),
    day: 6,
    cents: 67000,
  },
  {
    name: 'Dentista',
    category: 'Saúde',
    who: 1,
    start: month(4),
    day: 17,
    cents: 96000,
  },
  {
    name: 'Conserto do carro',
    category: 'Transporte',
    who: 0,
    start: month(5),
    day: 13,
    cents: 142000,
  },
  {
    name: 'Viagem de férias',
    category: 'Lazer',
    who: null,
    start: month(7),
    day: 2,
    cents: 468000,
  },
  {
    name: 'Show',
    category: 'Lazer',
    who: null,
    start: month(9),
    day: 19,
    cents: 52000,
  },
  {
    name: 'Presentes de fim de ano',
    category: 'Compras',
    who: null,
    start: month(12),
    day: 15,
    cents: 93000,
  },
];

const EXTRA_INCOME: {
  name: string;
  who: 0 | 1;
  month: number;
  cents: number;
}[] = [
  { name: 'Freela', who: 1, month: 3, cents: 180000 },
  { name: 'Bônus', who: 0, month: 6, cents: 420000 },
  { name: 'Freela', who: 1, month: 8, cents: 240000 },
  { name: 'Freela', who: 1, month: 10, cents: 150000 },
  { name: '13º salário', who: 0, month: 12, cents: 650000 },
  { name: '13º salário', who: 1, month: 12, cents: 540000 },
];

function wave(index: number, salt: number): number {
  return ((index * 37 + salt * 53) % 61) - 30;
}

function percentOf(cents: number, percent: number): number {
  const scaled = cents * percent + 50;
  return (scaled - (scaled % 100)) / 100;
}

function variableOf(monthNumber: number): SeedExpense[] {
  return VARIABLE.map((item, salt) => ({
    name: item.name,
    category: item.category,
    who: item.who,
    start: month(monthNumber),
    day: item.day,
    cents: percentOf(item.base, 100 + wave(monthNumber, salt)),
  }));
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('O seed de desenvolvimento não roda em produção.');
  }
  const db = databaseClient();
  try {
    const [first] = DEV_ACCOUNTS;
    if (await db.user.findUnique({ where: { email: first.email } })) return;

    const passwordHash = await hash(DEV_PASSWORD);
    const spaceId = randomUUID();
    const users = DEV_ACCOUNTS.map((account) => ({
      ...account,
      id: randomUUID(),
      passwordHash,
    }));
    const categories = DEFAULT_CATEGORIES.map((category, position) => ({
      ...category,
      id: randomUUID(),
      spaceId,
      position,
      changeSeq: 1,
    }));
    const categoryId = (name: string) => {
      const found = categories.find((category) => category.name === name);
      if (!found) throw new Error(`Categoria do seed não existe: ${name}`);
      return found.id;
    };

    const months = Array.from({ length: 12 }, (_, index) => index + 1);
    const expenses = [
      ...FIXED,
      ...OCCASIONAL,
      ...months.flatMap(variableOf),
    ].map((item, index) => ({
      id: randomUUID(),
      spaceId,
      name: item.name,
      categoryId: categoryId(item.category),
      spentById: item.who === null ? null : users[item.who].id,
      startMonth: monthToDate(item.start),
      day: item.day ?? null,
      kind: item.kind ?? ('ONE_OFF' as const),
      totalCents: item.cents,
      installments: item.installments ?? null,
      firstInstallment: item.installments ? 1 : null,
      endMonth: item.end ? monthToDate(item.end) : null,
      changeSeq: index + 2,
    }));
    const incomes = [
      ...months.flatMap((number) => [
        { name: 'Salário', who: 0, month: number, cents: 650000 },
        { name: 'Salário', who: 1, month: number, cents: 540000 },
      ]),
      ...EXTRA_INCOME,
    ].map((income, index) => ({
      id: randomUUID(),
      spaceId,
      name: income.name,
      memberId: users[income.who].id,
      amountCents: income.cents,
      month: monthToDate(month(income.month)),
      changeSeq: expenses.length + index + 2,
    }));

    await db.$transaction([
      db.user.createMany({ data: users }),
      db.space.create({
        data: {
          id: spaceId,
          name: SPACE_NAME,
          changeSeq: expenses.length + incomes.length + 1,
        },
      }),
      db.spaceMember.createMany({
        data: users.map((user, index) => ({
          spaceId,
          userId: user.id,
          role: index === 0 ? ('OWNER' as const) : ('MEMBER' as const),
        })),
      }),
      db.category.createMany({ data: categories }),
      db.expense.createMany({ data: expenses }),
      db.income.createMany({ data: incomes }),
    ]);
  } finally {
    await db.$disconnect();
  }
}

void main();
