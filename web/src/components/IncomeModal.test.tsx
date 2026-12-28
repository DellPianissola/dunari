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
  renderUi(<IncomeModal opened turn={1} income={target} onClose={onClose} />);
  return { ...value, onClose };
}

describe('IncomeModal', () => {
  it('names what is missing before saving', () => {
    const { saveIncome } = open(SALARY);

    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '' } });
    expect(
      screen.getByRole('button', { name: 'Informe o valor' }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Valor'), {
      target: { value: '5.000' },
    });
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: ' ' } });
    expect(
      screen.getByRole('button', { name: 'Informe o nome' }),
    ).toBeDisabled();
    expect(saveIncome).not.toHaveBeenCalled();
  });

  it('shows no form while there is no income to edit', () => {
    open(null);
    expect(screen.queryByLabelText('Valor')).toBeNull();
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
    open(SALARY, false);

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
