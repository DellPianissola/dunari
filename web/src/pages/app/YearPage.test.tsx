import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { expense, income, spaceValue } from '../../../testing/fixtures';
import { renderUi } from '../../../testing/render';
import { YearPage } from './YearPage';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

function show(patch: Parameters<typeof spaceValue>[0] = {}) {
  space.current = spaceValue({
    expenses: [
      expense({ id: 'a', startMonth: '2026-01', totalCents: 150000 }),
      expense({ id: 'b', startMonth: '2026-02', totalCents: 40000 }),
    ],
    incomes: [
      income({ id: 'a', month: '2026-01', amountCents: 100000 }),
      income({ id: 'b', month: '2026-02', amountCents: 100000 }),
    ],
    ...patch,
  }) as never;
  const onYear = vi.fn();
  const onOpenMonth = vi.fn();
  renderUi(<YearPage year={2026} onYear={onYear} onOpenMonth={onOpenMonth} />);
  return { onYear, onOpenMonth };
}

const cells = (month: string) =>
  within(
    screen.getByRole('button', { name: month }).closest('tr') as HTMLElement,
  ).getAllByRole('cell');

describe('YearPage', () => {
  it('totals the year', () => {
    show();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Visão anual' }),
    ).toBeVisible();
    expect(screen.getByText('2026')).toBeVisible();
    expect(screen.getByText('R$ 2.000,00')).toBeVisible();
    expect(screen.getByText('R$ 1.900,00')).toBeVisible();
    expect(screen.getByText('R$ 100,00', { selector: 'p span' })).toBeVisible();
  });

  it('writes each month with balance and accumulated', () => {
    show();

    expect(cells('Janeiro').map((cell) => cell.textContent)).toEqual([
      'R$\u00a01.000,00',
      'R$\u00a01.500,00',
      '-R$\u00a0500,00',
      '-R$\u00a0500,00',
    ]);
    expect(cells('Fevereiro').map((cell) => cell.textContent)).toEqual([
      'R$\u00a01.000,00',
      'R$\u00a0400,00',
      'R$\u00a0600,00',
      'R$\u00a0100,00',
    ]);
  });

  it('paints a negative and a positive balance and leaves zero neutral', () => {
    show();

    expect(cells('Janeiro')[2]).toHaveAttribute('data-tone', 'negative');
    expect(cells('Fevereiro')[2]).toHaveAttribute('data-tone', 'positive');
    expect(cells('Março')[2]).toHaveTextContent('R$ 0,00');
    expect(cells('Março')[2]).not.toHaveAttribute('data-tone');
  });

  it('sorts the table by the column clicked, biggest first, then flips', () => {
    show();
    const order = () =>
      within(screen.getAllByRole('rowgroup')[1])
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent);
    const header = (name: string) => screen.getByRole('columnheader', { name });

    expect(order().slice(0, 2)).toEqual(['Janeiro', 'Fevereiro']);
    expect(header('Mês')).toHaveAttribute('aria-sort', 'ascending');

    fireEvent.click(within(header('Gastos')).getByRole('button'));
    expect(order().slice(0, 3)).toEqual(['Janeiro', 'Fevereiro', 'Março']);
    expect(header('Gastos')).toHaveAttribute('aria-sort', 'descending');
    expect(header('Mês')).not.toHaveAttribute('aria-sort');

    fireEvent.click(within(header('Saldo do mês')).getByRole('button'));
    expect(order()[0]).toBe('Fevereiro');
    expect(order()[11]).toBe('Janeiro');

    fireEvent.click(within(header('Saldo do mês')).getByRole('button'));
    expect(order()[0]).toBe('Janeiro');
    expect(header('Saldo do mês')).toHaveAttribute('aria-sort', 'ascending');

    fireEvent.click(within(header('Mês')).getByRole('button'));
    expect(order()).toHaveLength(12);
    expect(order().slice(0, 2)).toEqual(['Janeiro', 'Fevereiro']);
  });

  it('steps the year and opens a month', () => {
    const { onYear, onOpenMonth } = show();

    fireEvent.click(screen.getByRole('button', { name: 'Ano seguinte' }));
    expect(onYear).toHaveBeenCalledWith(2027);
    fireEvent.click(screen.getByRole('button', { name: 'Ano anterior' }));
    expect(onYear).toHaveBeenCalledWith(2025);

    fireEvent.click(screen.getByRole('button', { name: 'Março' }));
    expect(onOpenMonth).toHaveBeenCalledWith('2026-03');
  });

  it('restarts the accumulated balance from the opening balance', () => {
    show({
      openingBalances: [
        { id: 'o1', month: '2026-02', amountCents: 1000000, deleted: false },
      ],
    });

    expect(cells('Janeiro')[3]).toHaveTextContent('-R$ 500,00');
    expect(cells('Fevereiro')[3]).toHaveTextContent('R$ 10.600,00');
    expect(cells('Março')[3]).toHaveTextContent('R$ 10.600,00');
  });
});
