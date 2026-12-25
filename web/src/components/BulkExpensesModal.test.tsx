import { act, fireEvent, screen, waitFor } from '@testing-library/react';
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

  const settled = () => waitFor(() => expect(cell('Nome', 1)).toHaveFocus());
  const press = (key: string, more = {}) => {
    const target = document.activeElement as HTMLElement;
    act(() => {
      fireEvent.keyDown(target, { key, code: key, ...more });
    });
  };

  it('fills one expense after another with Enter alone', async () => {
    const { addExpenses } = open();
    await settled();

    type('Nome', 1, 'Feira');
    press('Enter');
    expect(cell('Valor', 1)).toHaveFocus();
    type('Valor', 1, '82,40');
    press('Enter');
    expect(cell('Categoria', 1)).toHaveFocus();
    type('Categoria', 1, 'merc');
    press('Enter');
    expect(cell('Categoria', 1)).toHaveValue('Mercado');
    await waitFor(() => expect(cell('Nome', 2)).toHaveFocus());

    press('Enter');
    expect(
      screen.getByRole('button', { name: 'Lançar 1 gasto' }),
    ).toHaveFocus();
    expect(lines()).toBe(2);
    expect(addExpenses).not.toHaveBeenCalled();
  });

  it('goes to the installments when the payment asks for them', async () => {
    open();
    await settled();
    type('Nome', 1, 'Tênis');
    act(() => cell('Pagamento', 1).focus());
    type('Pagamento', 1, 'par');
    press('Enter');
    expect(cell('Parcelas', 1)).toHaveFocus();
    expect(cell('Pagamento', 1)).toHaveValue('Parcelado');
  });

  it('launches with Ctrl+Enter, taking the option being typed', async () => {
    const { addExpenses } = open();
    await settled();
    type('Nome', 1, 'Feira');
    type('Valor', 1, '10');
    act(() => cell('Categoria', 1).focus());
    type('Categoria', 1, 'merc');
    press('Enter', { ctrlKey: true });
    expect(addExpenses).toHaveBeenCalledWith([
      expect.objectContaining({ categoryId: 'market' }),
    ]);
  });

  it('opens a line when Tab leaves the last field, and not from a blank one', async () => {
    open();
    await settled();
    act(() => cell('Pagamento', 1).focus());
    press('Tab');
    expect(lines()).toBe(1);

    type('Nome', 1, 'Feira');
    press('Tab', { shiftKey: true });
    expect(lines()).toBe(1);
    press('Tab');
    await waitFor(() => expect(cell('Nome', 2)).toHaveFocus());
  });

  it('keeps the category being typed when Tab leaves it', async () => {
    open();
    await settled();
    act(() => cell('Categoria', 1).focus());
    type('Categoria', 1, 'merc');
    press('Tab');
    expect(cell('Categoria', 1)).toHaveValue('Mercado');
  });

  it('walks the grid with the arrows', async () => {
    open();
    await settled();
    type('Nome', 1, 'Feira');
    type('Valor', 1, '10');
    act(() => cell('Valor', 1).focus());
    press('ArrowDown');
    await waitFor(() => expect(cell('Valor', 2)).toHaveFocus());
    press('ArrowDown');
    expect(lines()).toBe(2);
    press('ArrowUp');
    expect(cell('Nome', 2)).toHaveFocus();
    press('ArrowUp');
    expect(cell('Nome', 1)).toHaveFocus();
    press('ArrowRight');
    expect(cell('Valor', 1)).toHaveFocus();
    press('ArrowLeft');
    expect(cell('Nome', 1)).toHaveFocus();
  });

  it('walks from the lines to the buttons and back', async () => {
    open();
    await settled();
    const button = (name: string) => screen.getByRole('button', { name });
    press('ArrowDown');
    expect(button('Adicionar gasto')).toHaveFocus();
    press('ArrowDown');
    expect(button('Cancelar')).toHaveFocus();
    press('ArrowRight');
    expect(button('Cancelar')).toHaveFocus();
    press('ArrowUp');
    press('ArrowUp');
    expect(cell('Nome', 1)).toHaveFocus();

    type('Nome', 1, 'Feira');
    act(() => button('Cancelar').focus());
    press('ArrowRight');
    expect(button('Lançar 1 gasto')).toHaveFocus();
    press('ArrowLeft');
    expect(button('Cancelar')).toHaveFocus();
  });

  it('repeats the typed day on the next lines', async () => {
    open();
    type('Nome', 1, 'Feira');
    add();
    type('Dia', 1, '10');
    expect(cell('Dia', 2)).toHaveValue('10');
    type('Nome', 2, 'Pão');
    add();
    expect(cell('Dia', 3)).toHaveValue('10');
  });

  it('leaves the arrows to the text while the caret is inside it', async () => {
    open();
    await settled();
    type('Nome', 1, 'Feira');
    const name = cell('Nome', 1) as HTMLInputElement;
    act(() => name.focus());
    act(() => name.setSelectionRange(2, 2));
    press('ArrowRight');
    expect(name).toHaveFocus();
    act(() => name.setSelectionRange(5, 5));
    press('ArrowRight');
    expect(cell('Valor', 1)).toHaveFocus();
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

  it('closes at once when nothing was typed', () => {
    const { onClose } = open();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('asks before throwing away what was typed', async () => {
    const { onClose } = open();
    await settled();
    type('Nome', 1, 'Feira');

    press('Escape');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('perde o que foi');
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(cell('Nome', 1)).toHaveValue('Feira');
    expect(cell('Nome', 1)).toHaveFocus();

    press('Escape');
    press('ArrowLeft');
    const leave = screen.getByRole('button', { name: 'Descartar' });
    expect(leave).toHaveFocus();
    fireEvent.click(leave);
    expect(onClose).toHaveBeenCalledTimes(1);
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
