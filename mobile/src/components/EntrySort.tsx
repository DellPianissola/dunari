import { useState } from 'react';
import { View } from 'react-native';
import {
  ENTRY_ORDER_TEXTS,
  ENTRY_ORDERS,
  entryOrderLabel,
} from '@dunari/core/lib/entryGroups';
import { useLedgerFilter } from '@dunari/core/sync/ledgerFilter';
import { Option } from './Option';
import { RoundButton } from './RoundButton';
import { Sheet, SheetBody } from './Sheet';

export function EntrySort() {
  const { order, setOrder } = useLedgerFilter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <RoundButton
        label={`${ENTRY_ORDER_TEXTS.order}: ${entryOrderLabel(order)}`}
        icon="sort"
        onPress={() => setOpen(true)}
      />
      <Sheet
        visible={open}
        title={ENTRY_ORDER_TEXTS.order}
        onClose={() => setOpen(false)}
      >
        <SheetBody last>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={ENTRY_ORDER_TEXTS.order}
          >
            {ENTRY_ORDERS.map((option) => (
              <Option
                key={option.value}
                option={option}
                checked={option.value === order}
                onPress={() => {
                  setOrder(option.value);
                  setOpen(false);
                }}
              />
            ))}
          </View>
        </SheetBody>
      </Sheet>
    </>
  );
}
