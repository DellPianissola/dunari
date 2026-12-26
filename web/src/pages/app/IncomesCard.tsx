import type { IncomeView } from '@dunari/contracts/ledger';
import type { SpaceView } from '@dunari/contracts/spaces';
import { emptyText } from '@dunari/core/lib/filters';
import { incomeCaption } from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { formatCents } from '@dunari/core/lib/money';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { MotionList } from '../../components/MotionList';
import { Card } from '../../components/PageHeader';

interface Props {
  month: YearMonth;
  incomes: IncomeView[];
  space: Pick<SpaceView, 'members'>;
  filtering?: boolean;
  onOpen(income?: IncomeView): void;
}

export function IncomesCard({
  month,
  incomes,
  space,
  filtering = false,
  onOpen,
}: Props) {
  return (
    <Card
      title={SCREEN_TEXTS.monthIncomes}
      tour="incomes"
      action={
        <button type="button" className="dunari-link" onClick={() => onOpen()}>
          {SCREEN_TEXTS.addIncome}
        </button>
      }
    >
      <MotionList
        className="dunari-rows"
        order={month}
        empty={emptyText('incomes', filtering)}
      >
        {incomes.map((income) => {
          const caption = incomeCaption(income, space);
          return (
            <li key={income.id}>
              <button type="button" onClick={() => onOpen(income)}>
                <span>
                  <strong>{income.name}</strong>
                  {caption && <small>{caption}</small>}
                </span>
                <span className="dunari-figure" data-tone="positive">
                  {formatCents(income.amountCents)}
                </span>
              </button>
            </li>
          );
        })}
      </MotionList>
    </Card>
  );
}
