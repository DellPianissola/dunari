import { screen } from '@testing-library/react-native';
import { yearRows } from '@dunari/core/lib/ledger';
import { MOTION } from '../../../../brand/theme';
import { shiftOf, settle, unsettled } from '../../../testing/motion';
import { inScreen, renderScreen } from '../../../testing/render';
import { expenseView, incomeView } from '../../../testing/space';
import { Offstage } from '../../motion';
import { barSunk } from './MonthBars';
import { YearBars } from './YearBars';

afterEach(settle);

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

  it('raises the bars on the first visit to a page mounted ahead', async () => {
    const { pass } = unsettled();
    const rows = yearRows([], [incomeView({ month: '2026-12' })], 2026);
    const sunk = () => shiftOf(screen.getByTestId('bar-2026-12-0').props.style);
    const deck = (offstage: boolean) =>
      inScreen(
        <Offstage value={offstage}>
          <YearBars rows={rows} />
        </Offstage>,
      );
    const view = await renderScreen(deck(true));
    await pass(1);
    expect(sunk()).toBe(barSunk(0));

    await view.rerender(deck(false));
    await pass(MOTION.duration.fast);
    expect(sunk()).toBeLessThan(barSunk(0));
    expect(sunk()).toBeGreaterThan(barSunk(100));
    await pass(MOTION.duration.count * 2);
    expect(sunk()).toBe(barSunk(100));
  });
});
