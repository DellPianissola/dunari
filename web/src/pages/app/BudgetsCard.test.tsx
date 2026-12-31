import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  budget,
  expense,
  goal,
  income,
  spaceValue,
} from '../../../testing/fixtures';
import { renderUi } from '../../../testing/render';
import { BudgetsCard } from './BudgetsCard';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

function show(
  patch: Parameters<typeof spaceValue>[0] = {},
  { month = '2026-12' } = {},
) {
  const value = spaceValue({
    expenses: [expense({ totalCents: 150000 })],
    budgets: [budget()],
    ...patch,
  });
  space.current = value as never;
  renderUi(<BudgetsCard month={month} />);
  return value;
}

const row = (name: string) =>
  screen.getByText(name).closest('li') as HTMLElement;

describe('BudgetsCard', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 15));
  });
  afterEach(() => vi.useRealTimers());

  it('shows what was used of each limit', () => {
    show();
    const home = within(row('Moradia'));
    expect(home.getByText('R$ 1.500,00 de R$ 2.000,00')).toBeVisible();
    expect(home.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '75',
    );
    expect(row('Moradia')).not.toHaveAttribute('data-over');
  });

  it('flags a category past its limit', () => {
    show({ budgets: [budget({ fixedCents: 100000 })] });
    expect(row('Moradia')).toHaveAttribute('data-over');
    expect(screen.getByText('150%')).toHaveAttribute('data-tone', 'negative');
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '100',
    );
  });

  it('sets a limit for a category that has none, for this month alone', () => {
    const { setBudget } = show();
    fireEvent.click(screen.getByRole('button', { name: 'Definir limite' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByRole('radio', { name: 'Moradia' })).toBeNull();
    expect(dialog.queryByRole('radio', { name: 'Antiga' })).toBeNull();
    expect(dialog.getByRole('radio', { name: 'Mercado' })).toBeChecked();
    expect(
      dialog.getByRole('button', { name: 'Informe o limite' }),
    ).toBeDisabled();

    fireEvent.change(dialog.getByLabelText('Valor fixo'), {
      target: { value: '800,00' },
    });
    fireEvent.click(dialog.getByRole('button', { name: 'Salvar limite' }));
    expect(setBudget).toHaveBeenCalledWith(
      {
        categoryId: 'market',
        fixedCents: 80000,
        percentBps: 0,
        endMonth: '2026-12',
      },
      '2026-12',
    );
  });

  it('edits a limit for every month and takes it away', () => {
    const { setBudget, clearBudget } = show();
    fireEvent.click(within(row('Moradia')).getByRole('button'));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByLabelText('Valor fixo')).toHaveValue('2.000,00');
    expect(dialog.getByRole('radio', { name: 'Todo mês' })).toBeChecked();

    fireEvent.change(dialog.getByLabelText('Valor fixo'), {
      target: { value: '2.500,00' },
    });
    fireEvent.click(dialog.getByRole('button', { name: 'Salvar limite' }));
    expect(setBudget).toHaveBeenCalledWith(
      { categoryId: 'home', fixedCents: 250000, percentBps: 0, endMonth: null },
      '2026-12',
    );

    fireEvent.click(within(row('Moradia')).getByRole('button'));
    const again = within(screen.getByRole('dialog'));
    fireEvent.click(again.getByRole('button', { name: 'Tirar limite' }));
    fireEvent.click(again.getByRole('button', { name: 'Tirar' }));
    expect(clearBudget).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'b1' }),
      '2026-12',
    );
  });

  it('takes the limit from a share of the incomes', () => {
    const { setBudget } = show({
      incomes: [income({ amountCents: 1000000 })],
      budgets: [budget({ fixedCents: 0, percentBps: 2000 })],
    });
    expect(
      within(row('Moradia')).getByText('R$ 1.500,00 de R$ 2.000,00'),
    ).toBeVisible();
    expect(within(row('Moradia')).getByText('20% das entradas')).toBeVisible();

    fireEvent.click(within(row('Moradia')).getByRole('button'));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByLabelText('% das entradas')).toHaveValue('20');
    fireEvent.change(dialog.getByLabelText('% das entradas'), {
      target: { value: '25' },
    });
    fireEvent.click(dialog.getByRole('button', { name: 'Salvar limite' }));
    expect(setBudget).toHaveBeenCalledWith(
      { categoryId: 'home', fixedCents: 0, percentBps: 2500, endMonth: null },
      '2026-12',
    );
  });

  it('holds the shares of goals and limits within the whole of the incomes', () => {
    show({
      goals: [goal({ fixedCents: 0, percentBps: 6000, startMonth: '2026-01' })],
      budgets: [budget({ fixedCents: 0, percentBps: 3000 })],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Definir limite' }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('% das entradas'), {
      target: { value: '20' },
    });
    expect(
      dialog.getByRole('button', { name: 'Só restam 10% das entradas' }),
    ).toBeDisabled();

    fireEvent.change(dialog.getByLabelText('% das entradas'), {
      target: { value: '10' },
    });
    expect(dialog.getByRole('button', { name: 'Salvar limite' })).toBeEnabled();
  });

  it('changes a past month alone', () => {
    show(
      { budgets: [budget({ startMonth: '2026-10' })] },
      { month: '2026-11' },
    );
    fireEvent.click(within(row('Moradia')).getByRole('button'));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByRole('radio', { name: 'Todo mês' })).toBeNull();
    expect(dialog.getByText(/só em novembro 2026/)).toBeVisible();
  });

  it('offers the first limit of the month', () => {
    show({ budgets: [] });
    expect(screen.getByText('Nenhum limite neste mês')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Definir limite' }),
    ).toBeVisible();
  });
});
