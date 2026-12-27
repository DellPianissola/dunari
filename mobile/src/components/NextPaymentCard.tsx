import { View } from 'react-native';
import type { ExpenseView } from '@dunari/core/api/spaces';
import { dueCaption, nextDue } from '@dunari/core/lib/ledger';
import { dueExpenses } from '@dunari/core/lib/paymentMethods';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { Card, MutedLine } from './Card';
import { ExpenseRow } from './ExpenseRow';

export function NextPaymentCard({
  onEdit,
}: {
  onEdit: (expense: ExpenseView) => void;
}) {
  const { expenses, paymentMethods } = useFilteredSpace();
  const due = nextDue(dueExpenses(expenses, paymentMethods), new Date());

  return (
    <Card title={SCREEN_TEXTS.nextPayment}>
      {due === null ? (
        <MutedLine text={SCREEN_TEXTS.noDue} />
      ) : (
        <View>
          <ExpenseRow entry={due} caption={dueCaption(due)} onEdit={onEdit} />
        </View>
      )}
    </Card>
  );
}
