import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { choose, field } from '../../testing/select';
import { incomeView, spaceValue } from '../../testing/space';
import { IncomeSheet } from './IncomeSheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const MONTH = '2026-12';

const space = spaceValue();
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useSpace).mockReturnValue(space);
});

describe('IncomeSheet', () => {
  it('names what is missing and saves the change to who received', async () => {
    const onClose = jest.fn();
    const income = incomeView({ month: MONTH, memberId: null });
    await renderScreen(
      <IncomeSheet visible income={income} onClose={onClose} />,
    );

    await fireEvent.changeText(screen.getByLabelText('Valor'), '');
    expect(button('Informe o valor')).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Valor'), '6500,00');
    await fireEvent.changeText(screen.getByLabelText('Nome'), ' ');
    expect(button('Informe o nome')).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Nome'), ' Salário ');
    await choose('De quem', 'Bia');
    await fireEvent.press(button('Salvar'));

    expect(space.saveIncome).toHaveBeenCalledWith(income.id, {
      name: 'Salário',
      month: MONTH,
      amountCents: 650000,
      memberId: 'bia',
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('shows no form while there is no income to edit', async () => {
    await renderScreen(
      <IncomeSheet visible income={null} onClose={jest.fn()} />,
    );
    expect(screen.queryByLabelText('Valor')).toBeNull();
  });

  it('keeps the month of the income being edited', async () => {
    const income = incomeView({ month: '2026-10', memberId: null });
    await renderScreen(
      <IncomeSheet visible income={income} onClose={jest.fn()} />,
    );
    expect(screen.getByText('Editar entrada')).toBeOnTheScreen();
    expect(screen.getByLabelText('Valor').props.value).toBe('6.500,00');
    expect(field('De quem')).toHaveAccessibleName('De quem: Os dois');

    await fireEvent.press(button('Salvar'));
    expect(space.saveIncome).toHaveBeenCalledWith(income.id, {
      name: 'Salário',
      month: '2026-10',
      amountCents: 650000,
      memberId: null,
    });
  });

  it('removes only after a second tap', async () => {
    const onClose = jest.fn();
    const income = incomeView();
    await renderScreen(
      <IncomeSheet visible income={income} onClose={onClose} />,
    );

    await fireEvent.press(button('Excluir'));
    expect(space.removeIncome).not.toHaveBeenCalled();

    await fireEvent.press(button('Confirmar exclusão'));
    expect(space.removeIncome).toHaveBeenCalledWith(income.id);
    expect(onClose).toHaveBeenCalled();
  });
});
