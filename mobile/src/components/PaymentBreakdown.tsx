import type { PaymentMethodView } from '@dunari/contracts/ledger';
import { categoryColorKey } from '@dunari/core/lib/categories';
import type { Share } from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { methodLabel, PAYMENT_TEXTS } from '@dunari/core/lib/paymentMethods';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { categoryHex, useTheme } from '../theme/theme';
import { Card } from './Card';
import { StackedBar } from './charts/StackedBar';
import { Rows } from './Rows';
import { ShareRow } from './ShareRow';

interface Props {
  month: YearMonth;
  paid: Share<PaymentMethodView>[];
}

export function PaymentBreakdown({ month, paid }: Props) {
  const { name } = useTheme();
  const { space } = useFilteredSpace();
  const shares = paid.map((share) => ({
    ...share,
    color: categoryHex(categoryColorKey(share.item.color), name),
  }));

  return (
    <Card title={PAYMENT_TEXTS.panel}>
      <StackedBar
        segments={shares.map(({ item, color, percent }) => ({
          key: item.id,
          color,
          percent,
        }))}
      />
      <Rows order={month}>
        {shares.map(({ item, color, cents, percent }) => (
          <ShareRow
            key={item.id}
            color={color}
            name={methodLabel(item, space.members)}
            cents={cents}
            percent={percent}
          />
        ))}
      </Rows>
    </Card>
  );
}
