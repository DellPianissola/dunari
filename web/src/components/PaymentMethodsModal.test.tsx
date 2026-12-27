import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { METHODS, SHARED, spaceValue } from '../../testing/fixtures';
import { renderUi } from '../../testing/render';
import { PaymentMethodsModal } from './PaymentMethodsModal';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

const [card, , check] = METHODS;

function open(patch: Parameters<typeof spaceValue>[0] = {}) {
  const value = spaceValue({
    space: SHARED,
    paymentMethods: METHODS,
    ...patch,
  });
  space.current = value as never;
  renderUi(<PaymentMethodsModal opened onClose={vi.fn()} />);
  return value;
}

const button = (name: string) => screen.getByRole('button', { name });

describe('PaymentMethodsModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists the active ones with whose they are and when they close, the archived apart', () => {
    open();

    const rows = within(
      screen.getByRole('list', { name: 'Contas e cartões' }),
    ).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'NubankChani · Fecha dia 20',
      'Pix',
    ]);
    expect(
      within(screen.getByRole('region', { name: 'Arquivadas' })).getByText(
        'Cheque',
      ),
    ).toBeVisible();
  });

  it('names what is missing and creates one, with an owner and a closing day', () => {
    const { savePaymentMethod } = open();
    fireEvent.click(button('Adicionar'));

    expect(screen.getByText('Nova conta ou cartão')).toBeInTheDocument();
    expect(button('Informe o nome')).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'pix ' },
    });
    expect(button('Já existe uma com esse nome')).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Inter' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Chani' }));
    fireEvent.click(
      screen.getByRole('textbox', { name: /^Dia de fechamento/ }),
    );
    expect(screen.getAllByRole('option')).toHaveLength(31);
    fireEvent.click(screen.getByRole('option', { name: '8' }));
    fireEvent.click(button('Salvar'));

    expect(savePaymentMethod).toHaveBeenCalledWith(null, {
      name: 'Inter',
      color: 'copper',
      ownerId: 'chani',
      closingDay: 8,
      archived: false,
    });
    expect(screen.getByText('Contas e cartões')).toBeInTheDocument();
  });

  it('edits one under its own name and does not ask whose it is of someone alone', () => {
    const { savePaymentMethod } = open({ space: spaceValue().space });
    fireEvent.click(screen.getByRole('button', { name: /^Nubank/ }));

    expect(screen.queryByRole('group', { name: 'De quem' })).toBeNull();
    expect(
      screen.getByRole('textbox', { name: /^Dia de fechamento/ }),
    ).toHaveValue('20');
    fireEvent.click(
      screen
        .getByRole('textbox', { name: /^Dia de fechamento/ })
        .parentElement!.querySelector('button')!,
    );
    fireEvent.click(button('Salvar'));

    expect(savePaymentMethod).toHaveBeenCalledWith(
      card,
      expect.objectContaining({ name: 'Nubank', closingDay: null }),
    );
  });

  it('archives only after saying what that does, and brings one back', () => {
    const { savePaymentMethod } = open();
    fireEvent.click(screen.getByRole('button', { name: /^Nubank/ }));
    fireEvent.click(button('Arquivar'));

    expect(screen.getByText(/continua nos gastos antigos/)).toBeVisible();
    expect(savePaymentMethod).not.toHaveBeenCalled();
    fireEvent.click(button('Confirmar'));
    expect(savePaymentMethod).toHaveBeenCalledWith(
      card,
      expect.objectContaining({ archived: true, closingDay: 20 }),
    );

    fireEvent.click(button('Reativar: Cheque'));
    expect(savePaymentMethod).toHaveBeenLastCalledWith(
      check,
      expect.objectContaining({ name: 'Cheque', archived: false }),
    );
  });

  it('goes back to the list without saving', () => {
    const { savePaymentMethod } = open();
    fireEvent.click(button('Adicionar'));
    fireEvent.click(button('Voltar para contas e cartões'));

    expect(button('Adicionar')).toBeVisible();
    expect(savePaymentMethod).not.toHaveBeenCalled();
  });
});
