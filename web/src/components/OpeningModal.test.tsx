import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { spaceValue } from '../../testing/fixtures';
import { renderUi } from '../../testing/render';
import { OpeningModal } from './OpeningModal';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

const SAVED = {
  id: 'o1',
  month: '2026-06',
  amountCents: -150000,
  deleted: false,
};

function open(patch: Parameters<typeof spaceValue>[0] = {}) {
  const value = spaceValue(patch);
  space.current = value as never;
  renderUi(<OpeningModal opened turn={1} month="2026-12" onClose={vi.fn()} />);
  return value;
}

const button = (name: string) => screen.getByRole('button', { name });
const type = (value: string) =>
  fireEvent.change(screen.getByLabelText('Quanto havia'), {
    target: { value },
  });

describe('OpeningModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sets the opening balance in the month on screen, debt included', () => {
    const { saveOpening } = open();

    expect(screen.getByText('Vale a partir de Dezembro 2026')).toBeVisible();
    expect(button('Informe o saldo')).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: 'Remover saldo inicial' }),
    ).toBe(null);
    type('-1.200,00');
    fireEvent.click(button('Salvar saldo inicial'));

    expect(saveOpening).toHaveBeenCalledWith({
      month: '2026-12',
      amountCents: -120000,
    });
  });

  it('names the dialog by its title alone', () => {
    open();
    expect(screen.getByRole('dialog', { name: 'Saldo inicial' })).toBeVisible();
    expect(button('Informação: Saldo inicial')).toBeVisible();
  });

  it('keeps the month of the one already saved when the amount changes', () => {
    const { saveOpening } = open({ openingBalances: [SAVED] });

    expect(screen.getByLabelText('Quanto havia')).toHaveValue('-1.500,00');
    expect(screen.getByText('Vale a partir de Junho 2026')).toBeVisible();
    type('300,00');
    fireEvent.click(button('Salvar saldo inicial'));

    expect(saveOpening).toHaveBeenCalledWith({
      month: '2026-06',
      amountCents: 30000,
    });
  });

  it('removes the opening balance after confirming', () => {
    const { removeOpening } = open({ openingBalances: [SAVED] });

    fireEvent.click(button('Remover saldo inicial'));
    expect(removeOpening).not.toHaveBeenCalled();
    fireEvent.click(button('Remover'));
    expect(removeOpening).toHaveBeenCalledTimes(1);
  });
});
