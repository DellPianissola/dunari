import { screen } from '@testing-library/react-native';
import { yearRows } from '@dunari/core/lib/ledger';
import { renderScreen } from '../../testing/render';
import { expenseView, incomeView } from '../../testing/space';
import { YearTable } from './YearTable';

describe('YearTable', () => {
  it('lists the twelve months with the balance of each one', async () => {
    const rows = yearRows(
      [expenseView({ kind: 'ONE_OFF', startMonth: '2026-11' })],
      [incomeView({ month: '2026-12' })],
      2026,
    );
    await renderScreen(<YearTable rows={rows} />);

    expect(screen.getByText('JAN')).toBeOnTheScreen();
    expect(screen.getByText('DEZ')).toBeOnTheScreen();
    expect(screen.getAllByText('R$ 6.500,00')).toHaveLength(2);
    expect(screen.getByText('R$ 2.170,00')).toHaveStyle({ color: '#102B32' });
    expect(screen.getByText('-R$ 2.170,00')).toHaveStyle({ color: '#A64035' });
  });
});
