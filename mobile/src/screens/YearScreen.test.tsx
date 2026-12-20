import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { expenseView, incomeView, spaceValue } from '../../testing/space';
import { YearScreen } from './YearScreen';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

describe('YearScreen', () => {
  it('adds up the year and steps to the neighbours', async () => {
    jest.mocked(useSpace).mockReturnValue(
      spaceValue({
        expenses: [expenseView({ startMonth: '2026-11' })],
        incomes: [incomeView()],
      }),
    );
    const onYear = jest.fn();
    await renderScreen(
      <YearScreen title="Visão anual" year={2026} onYear={onYear} />,
    );

    expect(screen.getByText('2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Entradas, R$ 6.500,00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Gastos, R$ 4.340,00')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Saldo do ano, R$ 2.160,00'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Ano seguinte'));
    expect(onYear).toHaveBeenLastCalledWith(2027);
    await fireEvent.press(screen.getByLabelText('Ano anterior'));
    expect(onYear).toHaveBeenLastCalledWith(2025);
  });
});
