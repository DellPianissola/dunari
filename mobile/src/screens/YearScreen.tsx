import { useDeferredValue } from 'react';
import { yearRows, yearTotals } from '@dunari/core/lib/ledger';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { Card } from '../components/Card';
import { YearBars } from '../components/charts/YearBars';
import { PeriodNavigator } from '../components/PeriodNavigator';
import { ScreenScroll } from '../components/ScreenScroll';
import { Slide } from '../components/Slide';
import { SummaryTiles } from '../components/SummaryTiles';
import { YearTable } from '../components/YearTable';

interface Props {
  year: number;
  onYear: (year: number) => void;
}

export function YearScreen({ year, onYear }: Props) {
  const { expenses, incomes } = useFilteredSpace();
  const shown = useDeferredValue(year);
  const rows = yearRows(expenses, incomes, shown);

  return (
    <ScreenScroll
      navigator={
        <PeriodNavigator
          label={String(year)}
          order={String(year)}
          previousLabel={SCREEN_TEXTS.previousYear}
          nextLabel={SCREEN_TEXTS.nextYear}
          onPrevious={() => onYear(year - 1)}
          onNext={() => onYear(year + 1)}
        />
      }
    >
      <SummaryTiles
        summary={yearTotals(rows)}
        balanceLabel={SCREEN_TEXTS.yearBalance}
      />
      <Card>
        <YearBars rows={rows} />
      </Card>
      <Card>
        <Slide order={String(shown)}>
          <YearTable rows={rows} />
        </Slide>
      </Card>
    </ScreenScroll>
  );
}
