import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SHARED, spaceValue } from '../../testing/fixtures';
import { restoreMotion, stubMotion } from '../../testing/motion';
import { renderUi } from '../../testing/render';
import { BulkExpensesModal } from './BulkExpensesModal';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

function open(patch: Parameters<typeof spaceValue>[0] = {}) {
  const value = spaceValue(patch);
  space.current = value as never;
  const onClose = vi.fn();
  renderUi(
    <BulkExpensesModal opened turn={1} month="2026-12" onClose={onClose} />,
  );
  return { ...value, onClose };
}

const cell = (label: string, line: number) =>
  screen.getByRole('textbox', { name: `${label}, linha ${line}` });
const type = (label: string, line: number, value: string) =>
  fireEvent.change(cell(label, line), { target: { value } });
const pick = (label: string, line: number, option: string) => {
  fireEvent.click(cell(label, line));
  fireEvent.click(screen.getByRole('option', { name: option }));
};
const lines = () =>
  screen.getAllByRole('textbox', { name: /^Nome, linha/ }).length;
const add = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar gasto' }));

describe('BulkExpensesModal', () => {
  afterEach(restoreMotion);

  it('animates a line in and fades a removed one out', () => {
    const played = stubMotion();
    open();
    add();
    const second = cell('Nome', 2).closest('.dunari-bulk-row');
    expect(played.some(({ element }) => element === second)).toBe(true);

    fireEvent.click(screen.getAllByRole('button', { name: /^Remover/ })[1]);
    expect(second).toHaveAttribute('data-leaving');
  });

  it('adds a line only when asked, following the one above', async () => {
    open();

    type('Nome', 1, 'Feira');
    pick('Categoria', 1, 'Mercado');
    expect(lines()).toBe(1);
    add();

    expect(lines()).toBe(2);
    expect(cell('Categoria', 2)).toHaveValue('Mercado');
    await waitFor(() => expect(cell('Nome', 2)).toHaveFocus());
  });

  it('launches every filled line at once', () => {
    const { addExpenses, onClose } = open();

    type('Nome', 1, 'Feira');
    type('Valor', 1, '82,40');
    pick('Categoria', 1, 'Mercado');
    type('Dia', 1, '12');
    add();
    type('Nome', 2, 'Tênis');
    type('Valor', 2, '300');
    pick('Pagamento', 2, 'Parcelado');
    type('Parcelas', 2, '2/3');
    expect(screen.getByText('R$ 382,40')).toBeVisible();
    expect(screen.getByText(/Escreva 3\/10/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Lançar 2 gastos' }));

    expect(addExpenses).toHaveBeenCalledWith([
      {
        name: 'Feira',
        totalCents: 8240,
        categoryId: 'market',
        spentById: null,
        day: 12,
        kind: 'ONE_OFF',
        startMonth: '2026-12',
        installments: null,
        firstInstallment: null,
        endMonth: null,
      },
      expect.objectContaining({
        name: 'Tênis',
        totalCents: 30000,
        kind: 'INSTALLMENT',
        installments: 3,
        firstInstallment: 2,
      }),
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it('points at the line that is incomplete instead of launching', () => {
    const { addExpenses } = open();

    type('Nome', 1, 'Feira');
    type('Valor', 1, '82,40');
    add();
    type('Nome', 2, 'Sem valor');
    pick('Categoria', 2, 'Moradia');
    fireEvent.click(screen.getByRole('button', { name: 'Lançar 2 gastos' }));

    expect(addExpenses).not.toHaveBeenCalled();
    expect(screen.getByText('Escolha a categoria')).toBeVisible();
    expect(screen.getByText('Informe o valor')).toBeVisible();
    expect(cell('Nome', 2)).toBeInvalid();
    expect(cell('Nome', 2)).toHaveAccessibleErrorMessage('Informe o valor');
    expect(cell('Nome', 1)).toHaveFocus();
    expect(
      screen.getByRole('button', { name: 'Corrija as linhas marcadas' }),
    ).toBeEnabled();
  });

  it('fills the lines from a table pasted into the name', () => {
    open();

    fireEvent.paste(cell('Nome', 1), {
      clipboardData: {
        getData: () => 'Feira\t12\tMercado\t82,40\nPadaria\t\t\t18,50',
      },
    });

    expect(lines()).toBe(2);
    expect(cell('Nome', 1)).toHaveValue('Feira');
    expect(cell('Valor', 1)).toHaveValue('82,40');
    expect(cell('Categoria', 1)).toHaveValue('Mercado');
    expect(cell('Dia', 1)).toHaveValue('12');
    expect(cell('Valor', 2)).toHaveValue('18,50');
  });

  it('walks down the column on Enter and opens a line after the last', async () => {
    const { addExpenses } = open();

    type('Nome', 1, 'Feira');
    add();
    type('Nome', 2, 'Padaria');
    fireEvent.keyDown(cell('Valor', 1), { key: 'Enter' });
    expect(cell('Valor', 2)).toHaveFocus();

    fireEvent.keyDown(cell('Valor', 2), { key: 'Enter' });
    await waitFor(() => expect(cell('Valor', 3)).toHaveFocus());
    fireEvent.keyDown(cell('Valor', 3), { key: 'Enter' });
    expect(lines()).toBe(3);
    expect(addExpenses).not.toHaveBeenCalled();
  });

  it('removes a line and keeps one when the last goes', () => {
    open();

    type('Nome', 1, 'Feira');
    add();
    type('Nome', 2, 'Padaria');
    fireEvent.click(screen.getByLabelText('Remover linha, linha 1'));
    expect(cell('Nome', 1)).toHaveValue('Padaria');

    fireEvent.click(screen.getByLabelText('Remover linha, linha 1'));
    expect(lines()).toBe(1);
    expect(cell('Nome', 1)).toHaveValue('');
    expect(screen.getByLabelText('Remover linha, linha 1')).toBeDisabled();
  });

  it('moves the focus to the neighbour of a removed line', () => {
    open();
    const removal = (line: number) =>
      screen.getByLabelText(`Remover linha, linha ${line}`);

    type('Nome', 1, 'Feira');
    add();
    type('Nome', 2, 'Padaria');
    add();
    type('Nome', 3, 'Mercado');

    fireEvent.click(removal(2));
    expect(cell('Nome', 2)).toHaveValue('Mercado');
    expect(removal(2)).toHaveFocus();
    fireEvent.click(removal(2));
    expect(removal(1)).toHaveFocus();
    fireEvent.click(removal(1));
    expect(cell('Nome', 1)).toHaveFocus();
  });

  it('asks who spent only in a shared space', () => {
    const { addExpenses } = open({ space: SHARED });

    type('Nome', 1, 'Feira');
    type('Valor', 1, '10');
    pick('Categoria', 1, 'Mercado');
    pick('Quem', 1, 'Chani');
    fireEvent.click(screen.getByRole('button', { name: 'Lançar 1 gasto' }));

    expect(addExpenses).toHaveBeenCalledWith([
      expect.objectContaining({ spentById: 'chani' }),
    ]);
  });

  it('has no column for who spent when the space has one person', () => {
    open();
    expect(screen.queryByRole('textbox', { name: 'Quem, linha 1' })).toBeNull();
  });
});
