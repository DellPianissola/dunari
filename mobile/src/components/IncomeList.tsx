import { View } from 'react-native';
import type { IncomeView } from '@dunari/core/api/spaces';
import { incomeCaption, monthIncomes } from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { useTheme } from '../theme/theme';
import { Button } from './Button';
import { Card, EmptyLine } from './Card';
import { ListRow } from './ListRow';

interface Props {
  month: YearMonth;
  onAdd: () => void;
  onEdit: (income: IncomeView) => void;
}

export function IncomeList({ month, onAdd, onEdit }: Props) {
  const { colors } = useTheme();
  const { incomes, space } = useSpace();
  const rows = monthIncomes(incomes, month);

  return (
    <Card title={SCREEN_TEXTS.monthIncomes}>
      {rows.length === 0 ? (
        <EmptyLine text={SCREEN_TEXTS.noIncomes} />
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
      <Button
        label={SCREEN_TEXTS.addIncome}
        onPress={onAdd}
        variant="quiet"
        icon="plus"
      />
    </Card>
  );
}
