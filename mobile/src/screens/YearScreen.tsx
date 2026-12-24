import { yearRows, yearTotals } from '@dunari/core/lib/ledger';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { Card } from '../components/Card';
import { YearBars } from '../components/charts/YearBars';
import { PeriodNavigator } from '../components/PeriodNavigator';
import { ScreenScroll } from '../components/ScreenScroll';
import { SummaryTiles } from '../components/SummaryTiles';
import { Turn } from '../components/Turn';
import { YearTable } from '../components/YearTable';

interface Props {
  title: string;
  year: number;
  onYear: (year: number) => void;
}

export function YearScreen({ title, year, onYear }: Props) {
  const { expenses, incomes } = useFilteredSpace();
  const rows = yearRows(expenses, incomes, year);

  return (
    <ScreenScroll
      title={title}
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
        <Turn order={String(year)}>
          <YearTable rows={rows} />
        </Turn>
      </Card>
    </ScreenScroll>
  );
}
