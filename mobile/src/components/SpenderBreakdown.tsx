import { View } from 'react-native';
import { byMember, monthEntries } from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { categoryHex, useTheme } from '../theme/theme';
import { Card, MutedLine } from './Card';
import { StackedBar } from './charts/StackedBar';
import { ShareRow } from './ShareRow';

export function SpenderBreakdown({ month }: { month: YearMonth }) {
  const { name } = useTheme();
  const { expenses, space } = useFilteredSpace();
  const shares = byMember(monthEntries(expenses, month), space.members).map(
    (share) => ({ ...share, color: categoryHex(share.item.color, name) }),
  );

  return (
    <Card title={SCREEN_TEXTS.byMember}>
      {shares.length === 0 ? (
        <MutedLine text={SCREEN_TEXTS.noExpenses} />
      ) : (
        <>
          <StackedBar
            segments={shares.map((share) => ({
              key: share.item.id,
              color: share.color,
              weight: share.cents,
              percent: share.percent,
            }))}
          />
          <View>
            {shares.map((share) => (
              <ShareRow
                key={share.item.id}
                color={share.color}
                name={share.item.name}
                cents={share.cents}
              />
            ))}
          </View>
        </>
      )}
    </Card>
  );
}
