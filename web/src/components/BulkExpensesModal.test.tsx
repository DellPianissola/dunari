import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expense, METHODS, SHARED, spaceValue } from '../../testing/fixtures';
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
const side = (name: string) =>
  fireEvent.click(screen.getByRole('radio', { name }));
const lines = () =>
  screen.getAllByRole('textbox', { name: /^Nome, linha/ }).length;
const add = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar lançamento' }));

describe('BulkExpensesModal', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 20) });
  });
  afterEach(() => {
    vi.useRealTimers();
    restoreMotion();
  });

  it('keeps the columns of a line with the line, so one leaving does not take the other side', () => {
    stubMotion();
    open();
    const head = document.querySelector('.dunari-bulk-head');
    const spent = cell('Nome', 1).closest('.dunari-bulk-row');
    expect(head).toHaveAttribute('data-side', 'expense');
    expect(spent).toHaveAttribute('data-side', 'expense');

    side('Entrada');

    expect(spent).toHaveAttribute('data-leaving');
    expect(spent).toHaveAttribute('data-side', 'expense');
    expect(head).toHaveAttribute('data-side', 'income');
    expect(cell('Nome', 1).closest('.dunari-bulk-row')).toHaveAttribute(
      'data-side',
      'income',
    );
  });

  it('offers today in the day list and writes its number', () => {
    open();

    pick('Dia', 1, 'Hoje');

    expect(cell('Dia', 1)).toHaveValue('20');
  });

  it('does not take today when Enter leaves a day typed and erased', () => {
    open();

    fireEvent.click(cell('Dia', 1));
    type('Dia', 1, '1');
    type('Dia', 1, '');
    fireEvent.keyDown(cell('Dia', 1), { key: 'Enter' });

    expect(cell('Dia', 1)).not.toHaveValue('20');
  });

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

  it('launches a line picked as an income, skipping what only an expense has', () => {
    const { addEntries } = open();

    side('Entrada');
    for (const label of ['Categoria', 'Dia', 'Pagamento', 'Pago com']) {
      expect(
        screen.queryByRole('textbox', { name: `${label}, linha 1` }),
      ).toBeNull();
    }
    type('Nome', 1, 'Salário');
    type('Valor', 1, '4.200,00');
    fireEvent.keyDown(cell('Valor', 1), { key: 'Enter' });
    expect(lines()).toBe(2);
    side('Gasto');
    expect(lines()).toBe(1);
    expect(cell('Categoria', 1)).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Lançar 1 entrada' }));

    expect(addEntries).toHaveBeenCalledWith(
      [],
      [
        {
          name: 'Salário',
          month: '2026-12',
          amountCents: 420000,
          memberId: null,
        },
      ],
    );
  });

  it('launches every filled line at once', () => {
    const { addEntries, onClose } = open();

    type('Nome', 1, 'Feira');
    type('Valor', 1, '82,40');
    pick('Categoria', 1, 'Mercado');
    pick('Dia', 1, '12');
    add();
    type('Nome', 2, 'Tênis');
    type('Valor', 2, '300,00');
    pick('Pagamento', 2, 'Parcelado');
    type('Parcelas', 2, '2/3');
    expect(screen.getByText('R$ 382,40')).toBeVisible();
    expect(screen.getByText(/Escreva 3\/10/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Lançar 2 gastos' }));

    expect(addEntries).toHaveBeenCalledWith(
      [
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
          paidWithId: null,
          afterClosing: false,
          endMonth: null,
        },
        expect.objectContaining({
          name: 'Tênis',
          totalCents: 30000,
          kind: 'INSTALLMENT',
          installments: 3,
          firstInstallment: 2,
          paidWithId: null,
          afterClosing: false,
        }),
      ],
      [],
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('points at the line that is incomplete instead of launching', () => {
    const { addEntries } = open();

    type('Nome', 1, 'Feira');
    type('Valor', 1, '82,40');
    add();
    type('Nome', 2, 'Sem valor');
    pick('Categoria', 2, 'Moradia');
    fireEvent.click(screen.getByRole('button', { name: 'Lançar 2 gastos' }));

    expect(addEntries).not.toHaveBeenCalled();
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
    const { addEntries } = open();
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
    expect(addEntries).not.toHaveBeenCalled();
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
    const { addEntries } = open();
    await settled();
    type('Nome', 1, 'Feira');
    type('Valor', 1, '10,00');
    act(() => cell('Categoria', 1).focus());
    type('Categoria', 1, 'merc');
    press('Enter', { ctrlKey: true });
    expect(addEntries).toHaveBeenCalledWith(
      [expect.objectContaining({ categoryId: 'market' })],
      [],
    );
  });

  it('opens a line when Tab leaves the last field, and not from a blank one', async () => {
    open();
    await settled();
    act(() => cell('Pago com', 1).focus());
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
    type('Valor', 1, '10,00');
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
    expect(button('Adicionar lançamento')).toHaveFocus();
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
    pick('Dia', 1, '10');
    pick('Dia', 1, '10');
    expect(cell('Dia', 1)).toHaveValue('');
    pick('Dia', 1, '10');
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
    const { addEntries } = open({ space: SHARED });

    type('Nome', 1, 'Feira');
    type('Valor', 1, '10,00');
    pick('Categoria', 1, 'Mercado');
    pick('Quem', 1, 'Chani');
    fireEvent.click(screen.getByRole('button', { name: 'Lançar 1 gasto' }));

    expect(addEntries).toHaveBeenCalledWith(
      [expect.objectContaining({ spentById: 'chani' })],
      [],
    );
  });

  it('takes what each line was paid with, repeats it on the next and says when one moves', () => {
    const { addEntries } = open({ paymentMethods: METHODS });

    type('Nome', 1, 'Feira');
    type('Valor', 1, '10,00');
    pick('Categoria', 1, 'Mercado');
    pick('Dia', 1, '25');
    expect(screen.queryByRole('option', { name: 'Cheque' })).toBeNull();
    expect(screen.queryByText(/entra no mês seguinte/)).toBeNull();
    pick('Pago com', 1, 'Nubank');
    expect(screen.getByText(/entra no mês seguinte/)).toBeVisible();
    add();
    expect(cell('Pago com', 2)).toHaveValue('Nubank');
    type('Nome', 2, 'Pão');
    type('Valor', 2, '5,00');
    pick('Pago com', 2, 'Pix');
    fireEvent.click(screen.getByRole('button', { name: 'Lançar 2 gastos' }));

    expect(addEntries).toHaveBeenCalledWith(
      [
        expect.objectContaining({ paidWithId: 'card', startMonth: '2027-01' }),
        expect.objectContaining({ paidWithId: 'pix', startMonth: '2026-12' }),
      ],
      [],
    );
  });

  it('creates a payment method from the list, under the name being typed, and takes it', async () => {
    const { addEntries, savePaymentMethod } = open({
      paymentMethods: METHODS,
      savePaymentMethod: vi.fn(() => 'inter'),
    });
    type('Nome', 1, 'Feira');
    type('Valor', 1, '10,00');
    pick('Categoria', 1, 'Mercado');
    fireEvent.click(cell('Pago com', 1));
    type('Pago com', 1, 'Inter');
    fireEvent.click(screen.getByRole('option', { name: 'Adicionar' }));

    const dialog = await screen.findByRole('dialog', {
      name: 'Nova conta ou cartão',
    });
    expect(within(dialog).getByLabelText('Nome')).toHaveValue('Inter');
    expect(
      within(dialog).queryByRole('button', {
        name: 'Voltar para contas e cartões',
      }),
    ).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    expect(savePaymentMethod).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ name: 'Inter' }),
    );
    expect(addEntries).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Lançar 1 gasto' }));
    expect(addEntries).toHaveBeenCalledWith(
      [expect.objectContaining({ paidWithId: 'inter' })],
      [],
    );
  });

  it('creates a category from the list and leaves the line as it was when given up', async () => {
    const { addEntries, saveCategory, onClose } = open({
      saveCategory: vi.fn(() => 'pet'),
    });
    type('Nome', 1, 'Ração');
    type('Valor', 1, '10,00');
    pick('Categoria', 1, 'Adicionar categoria');
    const dialog = await screen.findByRole('dialog', {
      name: 'Nova categoria',
    });
    expect(within(dialog).getByLabelText('Nome')).toHaveValue('');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Nova categoria' }),
      ).toBeNull(),
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(saveCategory).not.toHaveBeenCalled();

    pick('Categoria', 1, 'Adicionar categoria');
    const again = await screen.findByRole('dialog', { name: 'Nova categoria' });
    fireEvent.change(within(again).getByLabelText('Nome'), {
      target: { value: 'Pet' },
    });
    fireEvent.click(
      within(again).getByRole('button', { name: 'Salvar categoria' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Lançar 1 gasto' }));

    expect(addEntries).toHaveBeenCalledWith(
      [expect.objectContaining({ categoryId: 'pet' })],
      [],
    );
  });

  it('opens the form instead of moving on when Enter takes the option to create', async () => {
    open({ paymentMethods: METHODS });
    await settled();
    cell('Pago com', 1).focus();
    type('Pago com', 1, 'Inter');
    press('Enter');

    expect(
      await screen.findByRole('dialog', { name: 'Nova conta ou cartão' }),
    ).toBeVisible();
    expect(lines()).toBe(1);
  });

  it('offers to create what it was paid with when the space has none', () => {
    open();
    fireEvent.click(cell('Pago com', 1));
    expect(screen.getByRole('option', { name: 'Adicionar' })).toBeVisible();
  });

  const statement = (text: string, size = text.length) => ({
    size,
    arrayBuffer: async () => new TextEncoder().encode(text).buffer,
  });
  const pickStatement = (file: ReturnType<typeof statement>) =>
    fireEvent.change(screen.getByLabelText('Importar extrato'), {
      target: { files: [file] },
    });

  it('fills the grid from a bank statement, after what was typed, and says what stayed out', async () => {
    const { addEntries } = open({
      expenses: [
        expense({ id: 'old', name: 'padaria', startMonth: '2026-10' }),
      ],
    });
    type('Nome', 1, 'Feira');
    type('Valor', 1, '10,00');
    pick('Categoria', 1, 'Mercado');
    pickStatement(
      statement(
        'Data;Histórico;Valor\n05/12/2026;Padaria;-12,50\n06/12/2026;Salário;6500,00\n30/11/2026;Uber;-20,00\n07/12/2026;Farmácia;-30,00',
      ),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      '3 gastos e 1 entrada do extrato. 1 vai para outro mês.',
    );
    expect(lines()).toBe(4);
    expect(cell('Nome', 3)).toHaveValue('Uber');
    expect(cell('Nome', 3)).toHaveAccessibleDescription('Novembro 2026');
    expect(cell('Nome', 2)).not.toHaveAccessibleDescription();
    expect(cell('Nome', 2)).toHaveValue('Padaria');
    expect(cell('Valor', 2)).toHaveValue('12,50');
    expect(cell('Dia', 2)).toHaveValue('5');
    expect(cell('Categoria', 2)).toHaveValue('Moradia');
    expect(cell('Categoria', 3)).toHaveValue('');
    side('Entrada');
    expect(lines()).toBe(1);
    expect(cell('Nome', 1)).toHaveValue('Salário');
    side('Gasto');

    pick('Categoria', 3, 'Mercado');
    pick('Categoria', 4, 'Mercado');
    fireEvent.click(
      screen.getByRole('button', { name: 'Lançar 5 lançamentos' }),
    );
    expect(addEntries).toHaveBeenCalledWith(
      [
        expect.objectContaining({ name: 'Feira' }),
        expect.objectContaining({ name: 'Padaria', totalCents: 1250, day: 5 }),
        expect.objectContaining({
          name: 'Uber',
          day: 30,
          startMonth: '2026-11',
        }),
        expect.objectContaining({ name: 'Farmácia', totalCents: 3000, day: 7 }),
      ],
      [
        {
          name: 'Salário',
          month: '2026-12',
          amountCents: 650000,
          memberId: null,
        },
      ],
    );
  });

  it('says so when the file is not a statement or is too big, and keeps the grid', async () => {
    open();
    type('Nome', 1, 'Feira');
    pickStatement(statement('qualquer coisa'));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Não achei uma tabela com data e valor nesse arquivo',
    );
    pickStatement(statement('%PDF-1.7'));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'PDF não é lido',
    );
    pickStatement({
      size: 1,
      arrayBuffer: () => Promise.reject(new Error('gone')),
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Não deu para abrir esse arquivo',
    );
    const arrayBuffer = vi.fn();
    pickStatement({ size: 2 * 1024 * 1024 + 1, arrayBuffer });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Arquivo grande demais',
    );
    expect(arrayBuffer).not.toHaveBeenCalled();
    expect(cell('Nome', 1)).toHaveValue('Feira');
  });

  it('has no column for who spent when the space has one person', () => {
    open();
    expect(screen.queryByRole('textbox', { name: 'Quem, linha 1' })).toBeNull();
  });
});
