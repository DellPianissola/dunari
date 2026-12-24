import { screen } from '@testing-library/react-native';
import { yearRows } from '@dunari/core/lib/ledger';
import { renderScreen } from '../../../testing/render';
import { expenseView, incomeView } from '../../../testing/space';
import { barSunk } from './MonthBars';
import { YearBars } from './YearBars';

describe('YearBars', () => {
  it('draws each month against the highest value of the year', async () => {
    const rows = yearRows(
      [expenseView({ kind: 'ONE_OFF', startMonth: '2026-12' })],
      [incomeView({ month: '2026-12' })],
      2026,
    );
    await renderScreen(<YearBars rows={rows} />);

    expect(
      screen.getByLabelText('Mês a mês, Entradas, Gastos'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('bar-2026-12-0')).toHaveStyle({
      transform: [{ translateY: barSunk(100) }],
    });
    expect(screen.getByTestId('bar-2026-12-1')).toHaveStyle({
      transform: [{ translateY: barSunk(33) }],
    });
    expect(screen.getByTestId('bar-2026-01-0')).toHaveStyle({
      transform: [{ translateY: barSunk(0) }],
    });
  });
});
