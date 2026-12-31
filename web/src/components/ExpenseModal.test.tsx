import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expense, METHODS, SHARED, spaceValue } from '../../testing/fixtures';
import { restoreMotion, stubMotion } from '../../testing/motion';
import { renderUi } from '../../testing/render';
import { ExpenseModal } from './ExpenseModal';
import { useEntryModal } from './useEntryModal';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

const SOFA = expense({
  id: 'sofa',
  name: 'Sofá',
  spentById: 'chani',
  startMonth: '2026-08',
  day: 20,
  kind: 'INSTALLMENT',
  totalCents: 389000,
  installments: 10,
  firstInstallment: 3,
});

const RENT = expense({
  id: 'rent',
  name: 'Aluguel',
  startMonth: '2026-01',
  kind: 'RECURRING',
  totalCents: 180000,
});

function open(target: typeof SOFA, onClose = vi.fn()) {
  const value = spaceValue({ space: SHARED });
  space.current = value as never;
  renderUi(
    <ExpenseModal
      opened
      turn={1}
      month="2026-12"
      expense={target}
      onClose={onClose}
    />,
  );
  return { ...value, onClose };
}

function Opener() {
  const { openExpense, modal } = useEntryModal('2026-12');
  return (
    <>
      <button type="button" onClick={() => openExpense()}>
        Abrir novo
      </button>
      <button type="button" onClick={() => openExpense(SOFA)}>
        Abrir sofá
      </button>
      {modal}
    </>
  );
}

const day = (name: string) => screen.getByRole('textbox', { name });

describe('ExpenseModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 15) });
  });
  afterEach(() => {
    vi.useRealTimers();
    restoreMotion();
  });

  it('offers today while the month open is the one running', () => {
    vi.setSystemTime(new Date(2026, 11, 20));
    open(RENT);

    fireEvent.click(day('Dia do vencimento'));
    fireEvent.click(screen.getByRole('option', { name: 'Hoje' }));

    expect(day('Dia do vencimento')).toHaveValue('20');
  });

  it('does not offer today in another month', () => {
    open(RENT);

    fireEvent.click(day('Dia do vencimento'));

    expect(screen.queryByRole('option', { name: 'Hoje' })).toBeNull();
    expect(screen.getAllByRole('option')).toHaveLength(31);
  });

  it('asks what it was paid with, and moves a purchase after the card closes', () => {
    stubMotion(false);
    const value = spaceValue({ paymentMethods: METHODS });
    space.current = value as never;
    renderUi(
      <ExpenseModal
        opened
        turn={1}
        month="2026-12"
        expense={expense({ id: 'shoes', name: 'Tênis', day: 25 })}
        onClose={vi.fn()}
      />,
    );
    const paidWith = screen.getByRole('textbox', { name: 'Pago com' });
    expect(day('Dia')).toHaveValue('25');
    expect(screen.queryByRole('status')).toBeNull();

    fireEvent.click(paidWith);
    expect(screen.queryByRole('option', { name: 'Cheque' })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'Nubank' }));
    expect(day('Dia da compra')).toHaveValue('25');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Entra em janeiro de 2027',
    );

    fireEvent.click(day('Dia da compra'));
    expect(screen.getAllByRole('option')).toHaveLength(31);
    fireEvent.click(screen.getByRole('option', { name: '20' }));
    fireEvent.click(day('Dia da compra'));
    fireEvent.click(screen.getByRole('option', { name: '20' }));
    expect(day('Dia da compra')).toHaveValue('');
    fireEvent.click(day('Dia da compra'));
    fireEvent.click(screen.getByRole('option', { name: '20' }));
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(value.saveExpense).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'shoes' }),
      expect.objectContaining({ paidWithId: 'card', startMonth: '2026-12' }),
      '2026-12',
    );
  });

  it('keeps the payment method an old expense has, even archived, and has no field without any', () => {
    const value = spaceValue({ paymentMethods: METHODS });
    space.current = value as never;
    const view = renderUi(
      <ExpenseModal
        opened
        turn={1}
        month="2026-12"
        expense={expense({ paidWithId: 'check' })}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole('textbox', { name: 'Pago com' })).toHaveValue(
      'Cheque',
    );
    view.unmount();
  });

  it('creates what it was paid with without leaving the expense', async () => {
    const { saveExpense } = open(RENT);
    const value = space.current as unknown as {
      savePaymentMethod: ReturnType<typeof vi.fn>;
    };
    value.savePaymentMethod.mockReturnValue('inter');
    fireEvent.click(screen.getByRole('textbox', { name: 'Pago com' }));
    fireEvent.click(screen.getByRole('option', { name: 'Adicionar' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Nova conta ou cartão',
    });
    fireEvent.change(within(dialog).getByLabelText('Nome'), {
      target: { value: 'Inter' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(value.savePaymentMethod).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ name: 'Inter' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(saveExpense).toHaveBeenCalledWith(
      RENT,
      expect.objectContaining({ paidWithId: 'inter' }),
      '2026-12',
    );
  });

  it('says what is missing on the button until the form is complete', () => {
    const { saveExpense, onClose } = open(RENT);

    fireEvent.change(screen.getByLabelText(/^Valor/), {
      target: { value: '' },
    });
    expect(
      screen.getByRole('button', { name: 'Informe o valor' }),
    ).toBeDisabled();
    expect(
      screen.queryByRole('radio', { name: 'Antiga' }),
    ).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Valor/), {
      target: { value: '1.297,20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(saveExpense).toHaveBeenCalledWith(
      RENT,
      expect.objectContaining({ kind: 'RECURRING', totalCents: 129720 }),
      '2026-12',
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('writes the texts and limits of the fields', () => {
    open(RENT);

    expect(screen.getByLabelText(/^Valor/)).toHaveAttribute(
      'placeholder',
      '0,00',
    );
    expect(screen.getByText('R$')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome')).toHaveAttribute('maxlength', '80');
    expect(day('Dia do vencimento')).toHaveAttribute('placeholder', 'Opcional');
  });

  it('names each group of choices and lets the arrows walk inside it', () => {
    open(RENT);

    const categories = screen.getByRole('radiogroup', { name: 'Categoria' });
    const spenders = screen.getByRole('radiogroup', { name: 'Quem gastou' });
    const names = (group: HTMLElement) =>
      within(group)
        .getAllByRole<HTMLInputElement>('radio')
        .map((radio) => radio.name);

    expect(within(categories).getAllByRole('radio')).toHaveLength(2);
    expect(new Set(names(categories)).size).toBe(1);
    expect(new Set(names(spenders)).size).toBe(1);
    expect(names(categories)[0]).not.toBe(names(spenders)[0]);
    expect(
      within(spenders)
        .getAllByRole('radio')
        .map((radio) => radio.tagName),
    ).toEqual(['INPUT', 'INPUT', 'INPUT']);
  });

  it('asks which instalment this month when a plan starts', () => {
    open(RENT);

    fireEvent.click(screen.getByRole('radio', { name: 'Parcelado' }));

    expect(screen.getByLabelText('Parcelas')).toBeInTheDocument();
    expect(screen.getByLabelText('Parcela deste mês')).toBeInTheDocument();
  });

  it('hides the first instalment of a plan that already runs', () => {
    const { saveExpense } = open(SOFA);

    expect(screen.getByLabelText('Parcelas')).toHaveValue('10');
    expect(screen.queryByLabelText('Parcela deste mês')).toBeNull();

    fireEvent.change(screen.getByLabelText('Parcelas'), {
      target: { value: '12' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(saveExpense).toHaveBeenCalledWith(
      SOFA,
      expect.objectContaining({
        startMonth: '2026-08',
        installments: 12,
        firstInstallment: 3,
        spentById: 'chani',
      }),
      '2026-12',
    );
  });

  it('saves a recurring edit with the original and the month on screen', () => {
    const { saveExpense } = open(RENT);

    fireEvent.change(screen.getByLabelText('Valor por mês'), {
      target: { value: '1.950,00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(saveExpense).toHaveBeenCalledWith(
      RENT,
      expect.objectContaining({
        kind: 'RECURRING',
        totalCents: 195000,
        startMonth: '2026-01',
        endMonth: null,
      }),
      '2026-12',
    );
  });

  it('removes only after a second, different button', () => {
    const { removeExpense, onClose } = open(SOFA);
    const remove = screen.getByRole('button', { name: 'Excluir' });

    fireEvent.click(remove);
    fireEvent.click(remove);

    expect(removeExpense).not.toHaveBeenCalled();
    expect(remove).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));

    expect(removeExpense).toHaveBeenCalledWith('sofa');
    expect(onClose).toHaveBeenCalled();
  });

  it('backs out of removing', () => {
    const { removeExpense } = open(SOFA);

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByRole('button', { name: 'Excluir' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeVisible();
    expect(removeExpense).not.toHaveBeenCalled();
  });
});

describe('useEntryModal', () => {
  it('gives the focus back to what opened the modal', async () => {
    space.current = spaceValue() as never;
    renderUi(<Opener />);
    const trigger = screen.getByRole('button', { name: 'Abrir novo' });

    trigger.focus();
    fireEvent.click(trigger);
    await screen.findByRole('dialog', { name: /^Novo lançamento/ });
    await waitFor(() =>
      expect(screen.getByLabelText('Nome, linha 1')).toHaveFocus(),
    );
    fireEvent.click(document.querySelector('.mantine-Modal-close') as Element);

    await waitFor(() => expect(trigger).toHaveFocus());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('gives the focus back after editing an expense', async () => {
    space.current = spaceValue() as never;
    renderUi(<Opener />);
    const trigger = screen.getByRole('button', { name: 'Abrir sofá' });

    trigger.focus();
    fireEvent.click(trigger);
    await screen.findByRole('dialog', { name: 'Editar gasto' });
    fireEvent.click(document.querySelector('.mantine-Modal-close') as Element);

    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('starts a clean form each time it opens', async () => {
    space.current = spaceValue() as never;
    renderUi(<Opener />);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir sofá' }));
    await screen.findByRole('dialog', { name: 'Editar gasto' });
    expect(screen.getByLabelText('Nome')).toHaveValue('Sofá');
    fireEvent.click(document.querySelector('.mantine-Modal-close') as Element);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Abrir novo' }));
    await screen.findByRole('dialog', { name: /^Novo lançamento/ });
    expect(screen.getByLabelText('Nome, linha 1')).toHaveValue('');
  });
});
