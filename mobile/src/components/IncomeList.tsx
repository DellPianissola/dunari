import { View } from 'react-native';
import type { IncomeView } from '@dunari/core/api/spaces';
import { emptyText } from '@dunari/core/lib/filters';
import { incomeCaption, monthIncomes } from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { useTheme } from '../theme/theme';
import { Button } from './Button';
import { Card, MutedLine } from './Card';
import { ListRow } from './ListRow';
import { Turn } from './Turn';

interface Props {
  month: YearMonth;
  onAdd: () => void;
  onEdit: (income: IncomeView) => void;
}

export function IncomeList({ month, onAdd, onEdit }: Props) {
  const { colors } = useTheme();
  const { incomes, space, filteringIncomes } = useFilteredSpace();
  const rows = monthIncomes(incomes, month);

  return (
    <Card title={SCREEN_TEXTS.monthIncomes}>
      <Turn order={month}>
        {rows.length === 0 ? (
          <MutedLine text={emptyText('incomes', filteringIncomes)} />
        ) : (
          <View>
            {rows.map((income) => (
              <ListRow
                key={income.id}
                name={income.name}
                caption={incomeCaption(income, space)}
                cents={income.amountCents}
                amountColor={colors.positive}
                onPress={() => onEdit(income)}
              />
            ))}
          </View>
        )}
      </Turn>
      <Button
        label={SCREEN_TEXTS.addIncome}
        onPress={onAdd}
        variant="quiet"
        icon="plus"
      />
    </Card>
  );
}
