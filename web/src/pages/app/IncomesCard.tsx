import type { IncomeView } from '@dunari/contracts/ledger';
import type { SpaceView } from '@dunari/contracts/spaces';
import { incomeCaption } from '@dunari/core/lib/ledger';
import { formatCents } from '@dunari/core/lib/money';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { Card } from '../../components/PageHeader';

interface Props {
  incomes: IncomeView[];
  space: Pick<SpaceView, 'members'>;
  onOpen(income?: IncomeView): void;
}

export function IncomesCard({ incomes, space, onOpen }: Props) {
  return (
    <Card
      title={SCREEN_TEXTS.monthIncomes}
      action={
        <button type="button" className="dunari-link" onClick={() => onOpen()}>
          {SCREEN_TEXTS.addIncome}
        </button>
      }
    >
      {incomes.length ? (
        <ul className="dunari-rows">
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
        </ul>
      ) : (
        <p className="dunari-empty">{SCREEN_TEXTS.noIncomes}</p>
      )}
    </Card>
  );
}
