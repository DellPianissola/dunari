import { View } from 'react-native';
import {
  byMember,
  coloredSpenders,
  inPlace,
  monthEntries,
} from '@dunari/core/lib/ledger';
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
  const shares = byMember(monthEntries(expenses, month), space.members);

  return (
    <Card title={SCREEN_TEXTS.byMember}>
      <StackedBar
        segments={inPlace(coloredSpenders(space.members), shares).map(
          ({ item, percent }) => ({
            key: item.id,
            color: categoryHex(item.color, name),
            percent,
          }),
        )}
      />
      {shares.length === 0 ? (
        <MutedLine text={SCREEN_TEXTS.noExpenses} />
      ) : (
        <View>
          {shares.map(({ item, cents }) => (
            <ShareRow
              key={item.id}
              color={categoryHex(item.color, name)}
              name={item.name}
              cents={cents}
            />
          ))}
        </View>
      )}
    </Card>
  );
}
