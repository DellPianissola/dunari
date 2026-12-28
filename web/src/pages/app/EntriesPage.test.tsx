import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  expense,
  income,
  METHODS,
  SHARED,
  spaceValue,
} from '../../../testing/fixtures';
import { LedgerFilterProvider } from '@dunari/core/sync/ledgerFilter';
import { renderUi, wholeText } from '../../../testing/render';
import { EntriesPage } from './EntriesPage';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

const EXPENSES = [
  expense({
    id: 'sofa',
    name: 'Sofá',
    kind: 'INSTALLMENT',
    startMonth: '2026-01',
    totalCents: 300000,
    installments: 3,
    firstInstallment: 1,
    paidWithId: null,
    day: 31,
    spentById: 'chani',
  }),
  expense({
    id: 'market',
    name: 'Feira',
    categoryId: 'market',
    totalCents: 20000,
  }),
];

function show(patch: Parameters<typeof spaceValue>[0] = {}) {
  space.current = spaceValue({
    expenses: EXPENSES,
    incomes: [income({ month: '2026-02' })],
    ...patch,
  }) as never;
  const onMonth = vi.fn();
  renderUi(
    <LedgerFilterProvider>
      <EntriesPage month="2026-02" onMonth={onMonth} />
    </LedgerFilterProvider>,
  );
  return onMonth;
}

describe('EntriesPage', () => {
  it('lists the expenses of the month with day, category and kind', () => {
    show({
      expenses: [...EXPENSES, expense({ id: 'x', startMonth: '2026-02' })],
    });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Lançamentos' }),
    ).toBeVisible();
    expect(screen.getByText('Fevereiro 2026')).toBeVisible();
    expect(
      screen.getByText(wholeText('2 lançamentos · R$\u00a02.000,00')),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: /Sofá/ })).toHaveTextContent(
      '28SofáMoradia · Parcela 2 de 3R$ 1.000,00',
    );
    expect(screen.getByRole('button', { name: /Aluguel/ })).toHaveTextContent(
      '·AluguelMoradia · À vistaR$ 1.000,00',
    );
    expect(screen.queryByText('Feira')).toBeNull();
  });

  it('says what each expense was paid with', () => {
    show({
      paymentMethods: METHODS,
      expenses: [
        expense({ id: 'x', startMonth: '2026-02', paidWithId: 'card' }),
      ],
    });

    expect(screen.getByRole('button', { name: /Aluguel/ })).toHaveTextContent(
      'Moradia · À vista · Nubank',
    );
  });

  it('splits what repeats every month from what is only of this one', () => {
    show({
      expenses: [
        ...EXPENSES,
        expense({ id: 'x', startMonth: '2026-02', name: 'Cinema', day: 3 }),
        expense({ id: 'n1', startMonth: '2026-01', name: 'Internet' }),
        expense({ id: 'n2', startMonth: '2026-02', name: 'Internet' }),
      ],
    });

    const [ledger] = screen.getAllByRole('list');
    expect(Array.from(ledger.children).map((row) => row.textContent)).toEqual([
      'Todo mêsR$\u00a01.000,00',
      '·InternetMoradia · À vistaR$\u00a01.000,00',
      'ParcelasR$\u00a01.000,00',
      '28SofáMoradia · Parcela 2 de 3R$\u00a01.000,00',
      'Só deste mêsR$\u00a01.000,00',
      '03CinemaMoradia · À vistaR$\u00a01.000,00',
    ]);
  });

  it('has no group heading when there is only one', () => {
    show();
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull();
  });

  it('orders the expenses as picked', async () => {
    show({
      expenses: [
        expense({ id: 'a', startMonth: '2026-02', name: 'Bar', day: 1 }),
        expense({
          id: 'b',
          startMonth: '2026-02',
          name: 'Tênis',
          day: 2,
          totalCents: 900000,
        }),
      ],
    });
    const names = () =>
      screen
        .getAllByRole('button', { name: /Bar|Tênis/ })
        .map((row) => row.querySelector('strong')?.textContent);
    expect(names()).toEqual(['Bar', 'Tênis']);

    fireEvent.click(
      screen.getByRole('button', { name: 'Ordenar por: Primeiros dias' }),
    );
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Maior valor' }),
    );
    expect(names()).toEqual(['Tênis', 'Bar']);
  });

  it('adds who spent when the space is shared', () => {
    show({ space: SHARED });

    expect(screen.getByRole('button', { name: /Sofá/ })).toHaveTextContent(
      'Moradia · Parcela 2 de 3 · Chani',
    );
  });

  it('shows the incomes of the month beside the expenses', () => {
    show();

    expect(screen.getByRole('button', { name: /Salário/ })).toHaveTextContent(
      'SalárioR$ 5.000,00',
    );
  });

  it('says so when the month is empty', () => {
    show({ expenses: [], incomes: [] });

    expect(
      screen.getByText(wholeText('0 lançamentos · R$\u00a00,00')),
    ).toBeVisible();
    expect(screen.getByText('Nenhum gasto neste mês.')).toBeVisible();
    expect(screen.getByText('Nenhuma entrada neste mês.')).toBeVisible();
  });

  it('steps the month and opens the expense form', async () => {
    const onMonth = show();

    fireEvent.click(screen.getByRole('button', { name: 'Mês seguinte' }));
    expect(onMonth).toHaveBeenCalledWith('2026-03');

    fireEvent.click(screen.getByRole('button', { name: 'Novo lançamento' }));
    expect(
      await screen.findByRole('dialog', { name: /^Novo lançamento/ }),
    ).toBeInTheDocument();
  });
});
