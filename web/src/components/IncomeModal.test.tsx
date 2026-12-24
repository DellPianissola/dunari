import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { income, SHARED, SOLO, spaceValue } from '../../testing/fixtures';
import { renderUi } from '../../testing/render';
import { IncomeModal } from './IncomeModal';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

const SALARY = income({ id: 'salary', month: '2026-10', memberId: 'chani' });

function open(target: typeof SALARY | null, shared = true) {
  const value = spaceValue({ space: shared ? SHARED : SOLO });
  const onClose = vi.fn();
  space.current = value as never;
  renderUi(
    <IncomeModal
      opened
      turn={1}
      month="2026-12"
      income={target}
      onClose={onClose}
    />,
  );
  return { ...value, onClose };
}

describe('IncomeModal', () => {
  it('saves a new income in the month on screen', () => {
    const { saveIncome, onClose } = open(null);

    expect(
      screen.getByRole('button', { name: 'Informe o valor' }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Valor'), {
      target: { value: '5.000' },
    });
    expect(
      screen.getByRole('button', { name: 'Informe o nome' }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Salário' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Chani' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(saveIncome).toHaveBeenCalledWith(null, {
      name: 'Salário',
      month: '2026-12',
      amountCents: 500000,
      memberId: 'chani',
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps the month of an income being edited', () => {
    const { saveIncome } = open(SALARY);

    expect(
      screen.getByRole('dialog', { name: 'Editar entrada' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Chani' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Os dois' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(saveIncome).toHaveBeenCalledWith('salary', {
      name: 'Salário',
      month: '2026-10',
      amountCents: 500000,
      memberId: null,
    });
  });

  it('does not ask whose income it is when one person owns the space', () => {
    open(null, false);

    expect(screen.queryByRole('radiogroup', { name: 'De quem' })).toBeNull();
  });

  it('removes in two steps', () => {
    const { removeIncome } = open(SALARY);

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(removeIncome).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));

    expect(removeIncome).toHaveBeenCalledWith('salary');
  });
});
