import type { ExpenseFields, ExpenseView } from '@dunari/contracts/ledger';
import {
  amountLabel,
  asksFirstInstallment,
  buildExpense,
  buildIncome,
  dayLabel,
  dayOptions,
  emptyExpenseForm,
  expenseFormOf,
  type ExpenseFormValues,
  expenseWrites,
  NAME_MAX_LENGTH,
  pickedDay,
  statementNote,
  todayOption,
} from './entryForms';
import { method } from '../../testing/paymentMethods';
import { EVERYONE } from './ledger';
import { LEDGER_LIMITS } from './limits';

const form = (over: Partial<ExpenseFormValues> = {}): ExpenseFormValues => ({
  ...emptyExpenseForm(),
  amount: '1.297,20',
  name: ' Sofá ',
  categoryId: 'home',
  ...over,
});

const fieldsOf = (
  values: ExpenseFormValues,
  month: string,
  original: ExpenseView | null = null,
): ExpenseFields => {
  const built = buildExpense(values, month, original);
  if (!('fields' in built)) throw new Error(built.missing);
  return built.fields;
};

const saved = (over: Partial<ExpenseView> = {}): ExpenseView => ({
  ...fieldsOf(form(), '2026-10'),
  id: 'original',
  deleted: false,
  ...over,
});

describe('entry forms', () => {
  it('build a one-off in cents, trimmed', () => {
    expect(buildExpense(form(), '2026-12')).toEqual({
      fields: {
        name: 'Sofá',
        categoryId: 'home',
        spentById: null,
        startMonth: '2026-12',
        day: null,
        kind: 'ONE_OFF',
        totalCents: 129720,
        installments: null,
        firstInstallment: null,
        paidWithId: null,
        afterClosing: false,
        endMonth: null,
      },
    });
  });

  it('keep installments only for an installment plan', () => {
    const built = buildExpense(
      form({
        kind: 'INSTALLMENT',
        installments: '10',
        firstInstallment: '3',
        paidWithId: null,
        spentBy: 'paul',
        day: '7',
      }),
      '2026-12',
    );
    expect(built).toMatchObject({
      fields: {
        installments: 10,
        firstInstallment: 3,
        paidWithId: null,
        afterClosing: false,
        spentById: 'paul',
        day: 7,
      },
    });
    expect(
      buildExpense(form({ kind: 'RECURRING', installments: '10' }), '2026-12'),
    ).toMatchObject({ fields: { installments: null, firstInstallment: null } });
  });

  it.each([
    [{ amount: '' }, 'Informe o valor'],
    [{ amount: '0' }, 'Informe o valor'],
    [{ name: '  ' }, 'Informe o nome'],
    [{ categoryId: null }, 'Escolha a categoria'],
    [{ name: 'a'.repeat(NAME_MAX_LENGTH + 1) }, 'Nome com até 80 caracteres'],
    [{ day: '32' }, 'Dia entre 1 e 31'],
    [{ day: '0' }, 'Dia entre 1 e 31'],
    [
      { kind: 'INSTALLMENT' as const, amount: '0,05', installments: '6' },
      'Valor baixo demais para parcelar',
    ],
    [{ kind: 'INSTALLMENT' as const, installments: '1' }, 'De 2 a 24 parcelas'],
    [
      { kind: 'INSTALLMENT' as const, installments: '25' },
      'De 2 a 24 parcelas',
    ],
    [
      {
        kind: 'INSTALLMENT' as const,
        installments: '3',
        firstInstallment: '4',
        paidWithId: null,
        afterClosing: false,
      },
      'Parcela deste mês inválida',
    ],
  ])('say what is missing for %p', (over, missing) => {
    expect(buildExpense(form(over), '2026-12')).toEqual({ missing });
  });

  it('accept a name at the limit and one cent per installment', () => {
    expect(
      fieldsOf(form({ name: 'a'.repeat(NAME_MAX_LENGTH) }), '2026-12').name,
    ).toHaveLength(LEDGER_LIMITS.nameMaxLength);
    expect(
      fieldsOf(
        form({ kind: 'INSTALLMENT', amount: '0,06', installments: '6' }),
        '2026-12',
      ).totalCents,
    ).toBe(6);
  });

  describe('editing an installment plan', () => {
    const plan = saved({
      kind: 'INSTALLMENT',
      startMonth: '2026-10',
      installments: 10,
      firstInstallment: 4,
      paidWithId: null,
      afterClosing: false,
    });

    it('asks which installment this month is only for a new plan', () => {
      expect(asksFirstInstallment('INSTALLMENT', null)).toBe(true);
      expect(asksFirstInstallment('INSTALLMENT', saved())).toBe(true);
      expect(asksFirstInstallment('INSTALLMENT', plan)).toBe(false);
      expect(asksFirstInstallment('ONE_OFF', null)).toBe(false);
    });

    it('keeps the start month and the installment it started at', () => {
      const edited = fieldsOf(
        {
          ...expenseFormOf(plan),
          amount: '900',
          installments: '12',
          firstInstallment: '6',
          paidWithId: null,
        },
        '2026-12',
        plan,
      );
      expect(edited).toMatchObject({
        startMonth: '2026-10',
        totalCents: 90000,
        installments: 12,
        firstInstallment: 4,
        paidWithId: null,
        afterClosing: false,
      });
    });

    it('refuses fewer installments than the one it started at', () => {
      expect(
        buildExpense(
          { ...expenseFormOf(plan), installments: '3' },
          '2026-12',
          plan,
        ),
      ).toEqual({ missing: 'No mínimo 4 parcelas' });
    });
  });

  describe('expense writes', () => {
    const newId = () => 'new';
    const rent = saved({
      kind: 'RECURRING',
      startMonth: '2026-10',
      totalCents: 200000,
    });
    const edit = (
      over: Partial<ExpenseFormValues>,
      month: string,
      original = rent,
    ) =>
      expenseWrites(
        original,
        fieldsOf({ ...expenseFormOf(original), ...over }, month, original),
        month,
        newId,
      );

    it('create a new expense under a new id', () => {
      const fields = fieldsOf(form(), '2026-12');
      expect(expenseWrites(null, fields, '2026-12', newId)).toEqual([
        { id: 'new', fields },
      ]);
    });

    it('end a recurring expense and start another when the value changes', () => {
      expect(
        edit({ amount: '2.500', name: 'Aluguel novo' }, '2026-12'),
      ).toEqual([
        {
          id: 'original',
          fields: expect.objectContaining({
            name: 'Sofá',
            totalCents: 200000,
            startMonth: '2026-10',
            endMonth: '2026-11',
          }),
        },
        {
          id: 'new',
          fields: expect.objectContaining({
            name: 'Aluguel novo',
            totalCents: 250000,
            startMonth: '2026-12',
            endMonth: null,
          }),
        },
      ]);
    });

    it('cross the year when closing the old value', () => {
      const [closed, opened] = edit({ amount: '2.500' }, '2027-01');
      expect(closed.fields.endMonth).toBe('2026-12');
      expect(opened.fields.startMonth).toBe('2027-01');
    });

    it('hand the end the expense already had to the new value', () => {
      const ending = { ...rent, endMonth: '2027-06' };
      const [closed, opened] = edit({ amount: '2.500' }, '2026-12', ending);
      expect(closed.fields.endMonth).toBe('2026-11');
      expect(opened.fields.endMonth).toBe('2027-06');
    });

    it.each([
      [
        'the month on screen is the start month',
        { amount: '2.500' },
        '2026-10',
      ],
      ['the value did not change', { name: 'Aluguel novo' }, '2026-12'],
      [
        'the month on screen is before the start',
        { amount: '2.500' },
        '2026-09',
      ],
      ['it stops being recurring', { kind: 'ONE_OFF' as const }, '2026-12'],
    ])('rewrite the same expense when %s', (_case, over, month) => {
      const writes = edit(over, month);
      expect(writes).toHaveLength(1);
      expect(writes[0]).toMatchObject({
        id: 'original',
        fields: { startMonth: '2026-10' },
      });
    });

    it('rewrite the same expense past its end', () => {
      const ended = { ...rent, endMonth: '2026-11' };
      expect(edit({ amount: '2.500' }, '2026-12', ended)).toEqual([
        {
          id: 'original',
          fields: expect.objectContaining({
            totalCents: 250000,
            endMonth: '2026-11',
          }),
        },
      ]);
    });
  });

  it('reopen an expense as it was typed', () => {
    const built = buildExpense(
      form({
        kind: 'INSTALLMENT',
        installments: '6',
        firstInstallment: '2',
        paidWithId: null,
        day: '15',
      }),
      '2026-12',
    );
    if (!('fields' in built)) throw new Error('expected fields');
    const reopened = expenseFormOf({
      ...built.fields,
      id: 'x',
      deleted: false,
    });
    expect(reopened).toEqual({
      amount: '1.297,20',
      name: 'Sofá',
      categoryId: 'home',
      spentBy: EVERYONE,
      kind: 'INSTALLMENT',
      installments: '6',
      firstInstallment: '2',
      paidWithId: null,
      day: '15',
    });
  });

  describe('paid with a card that closes a statement', () => {
    const methods = [
      method({ closingDay: 20 }),
      method({ id: 'pix', name: 'Pix', position: 1 }),
    ];
    const built = (
      over: Partial<ExpenseFormValues>,
      month: string,
      original: ExpenseView | null = null,
    ) => {
      const result = buildExpense(form(over), month, original, methods);
      if (!('fields' in result)) throw new Error(result.missing);
      return result.fields;
    };

    it('keeps the month of the screen up to the closing day and without a day', () => {
      expect(built({ paidWithId: 'card', day: '20' }, '2026-12')).toMatchObject(
        {
          startMonth: '2026-12',
          paidWithId: 'card',
        },
      );
      expect(built({ paidWithId: 'card' }, '2026-12').startMonth).toBe(
        '2026-12',
      );
      expect(
        built({ paidWithId: 'pix', day: '25' }, '2026-12').startMonth,
      ).toBe('2026-12');
    });

    it('puts a purchase after the closing day in the next month, and says so', () => {
      const late = buildExpense(
        form({ paidWithId: 'card', day: '21' }),
        '2026-12',
        null,
        methods,
      );
      expect(late).toMatchObject({ fields: { startMonth: '2027-01' } });
      expect(statementNote(late, '2026-12', null)).toBe(
        'Entra em janeiro de 2027',
      );
      expect(
        statementNote(buildExpense(form(), '2026-12'), '2026-12', null),
      ).toBeNull();
      expect(statementNote({ missing: 'x' }, '2026-12', null)).toBeNull();
    });

    it('moves an expense only by what changed when it is edited', () => {
      const late = saved({
        ...built({ paidWithId: 'card', day: '25' }, '2026-12'),
      });
      expect(late.startMonth).toBe('2027-01');
      const same = { paidWithId: 'card', day: '25' };
      expect(built(same, '2027-01', late).startMonth).toBe('2027-01');
      expect(built({ ...same, day: '5' }, '2027-01', late).startMonth).toBe(
        '2026-12',
      );
      expect(
        built({ ...same, paidWithId: null }, '2027-01', late).startMonth,
      ).toBe('2026-12');
      const early = saved({ startMonth: '2026-10', day: 25 });
      expect(built(same, '2026-10', early).startMonth).toBe('2026-11');
    });

    it('does not move what was saved before the closing day changed', () => {
      const before = saved({
        startMonth: '2026-12',
        day: 25,
        paidWithId: 'card',
      });
      const same = { paidWithId: 'card', day: '25' };
      expect(
        built({ ...same, name: 'Outro' }, '2026-12', before),
      ).toMatchObject({ startMonth: '2026-12', afterClosing: false });
      expect(built({ ...same, day: '10' }, '2026-12', before).startMonth).toBe(
        '2026-12',
      );
      expect(built({ ...same, day: '26' }, '2026-12', before)).toMatchObject({
        startMonth: '2027-01',
        afterClosing: true,
      });
      const moved = saved({
        startMonth: '2027-01',
        day: 15,
        paidWithId: 'card',
        afterClosing: true,
      });
      expect(
        built({ paidWithId: 'card', day: '15' }, '2027-01', moved),
      ).toMatchObject({ startMonth: '2027-01', afterClosing: true });
      expect(
        built({ paidWithId: 'card', day: '14' }, '2027-01', moved),
      ).toMatchObject({ startMonth: '2026-12', afterClosing: false });
    });

    it('moves the end of a recurring one along with its start', () => {
      const rent = saved({
        kind: 'RECURRING',
        startMonth: '2026-10',
        endMonth: '2026-12',
        day: 25,
      });
      expect(
        built(
          { kind: 'RECURRING', paidWithId: 'card', day: '25' },
          '2026-11',
          rent,
        ),
      ).toMatchObject({ startMonth: '2026-11', endMonth: '2027-01' });
    });

    it('calls the day the day of the purchase', () => {
      expect(dayLabel(methods, 'card', 'RECURRING')).toBe('Dia da compra');
      expect(dayLabel(methods, 'card', 'ONE_OFF')).toBe('Dia da compra');
      expect(dayLabel(methods, 'pix', 'RECURRING')).toBe('Dia do vencimento');
      expect(dayLabel(methods, null, 'INSTALLMENT')).toBe('Dia do vencimento');
      expect(dayLabel(methods, null, 'ONE_OFF')).toBe('Dia');
    });
  });

  it('label the amount by kind', () => {
    expect(amountLabel('ONE_OFF')).toBe('Valor');
    expect(amountLabel('INSTALLMENT')).toBe('Valor total');
    expect(amountLabel('RECURRING')).toBe('Valor por mês');
  });

  it('offer the days of the month for a single expense, and every day for one that repeats', () => {
    const days = (...asked: Parameters<typeof dayOptions>) =>
      dayOptions(...asked).map(({ value }) => value);
    expect(dayOptions('2026-02', 'ONE_OFF', '')[0]).toEqual({
      value: '1',
      label: '1',
    });
    expect(days('2026-02', 'ONE_OFF', '').at(-1)).toBe('28');
    expect(days('2028-02', 'ONE_OFF', '').at(-1)).toBe('29');
    expect(days('2026-12', 'ONE_OFF', '')).toHaveLength(31);
    expect(days('2026-02', 'RECURRING', '').at(-1)).toBe('31');
    expect(days('2026-02', 'INSTALLMENT', '').at(-1)).toBe('31');
    expect(days('2026-02', 'ONE_OFF', '30').at(-1)).toBe('30');
    expect(days('2026-02', 'ONE_OFF', '99').at(-1)).toBe('31');
  });

  it('offer today only in the month that is running', () => {
    const today = new Date(2026, 11, 20);
    expect(todayOption('2026-12', today)).toEqual({
      value: 'today',
      label: 'Hoje',
    });
    expect(todayOption('2026-11', today)).toBeNull();
    expect(todayOption('2027-01', today)).toBeNull();
    expect(pickedDay('today', today)).toBe('20');
    expect(pickedDay('7', today)).toBe('7');
    expect(pickedDay('', today)).toBe('');
  });

  it('build an income', () => {
    expect(
      buildIncome({ amount: '', name: '', memberId: 'everyone' }, '2026-12'),
    ).toEqual({
      missing: 'Informe o valor',
    });
    expect(
      buildIncome(
        {
          amount: '10',
          name: 'a'.repeat(NAME_MAX_LENGTH + 1),
          memberId: EVERYONE,
        },
        '2026-12',
      ),
    ).toEqual({ missing: 'Nome com até 80 caracteres' });
    expect(
      buildIncome(
        { amount: '6.500', name: 'Salário', memberId: 'paul' },
        '2026-12',
      ),
    ).toEqual({
      fields: {
        name: 'Salário',
        month: '2026-12',
        amountCents: 650000,
        memberId: 'paul',
      },
    });
  });
});
