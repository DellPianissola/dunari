import { Menu } from '@mantine/core';
import { IconArrowsSort, IconCheck } from '@tabler/icons-react';
import {
  ENTRY_ORDER_TEXTS,
  ENTRY_ORDERS,
  type EntryOrder,
  entryOrderLabel,
} from '@dunari/core/lib/entryGroups';
import { ICON_SIZE, POP_FROM_RIGHT } from '../../theme';

interface Props {
  order: EntryOrder;
  onOrder(order: EntryOrder): void;
}

export function EntrySort({ order, onOrder }: Props) {
  const label = entryOrderLabel(order);
  return (
    <Menu position="bottom-end" shadow="lg" transitionProps={POP_FROM_RIGHT}>
      <Menu.Target>
        <button
          type="button"
          className="dunari-filter"
          aria-label={`${ENTRY_ORDER_TEXTS.order}: ${label}`}
        >
          <IconArrowsSort aria-hidden size={ICON_SIZE.sm} />
          {label}
        </button>
      </Menu.Target>
      <Menu.Dropdown>
        {ENTRY_ORDERS.map((option) => (
          <Menu.Item
            key={option.value}
            aria-current={option.value === order || undefined}
            rightSection={
              option.value === order && (
                <IconCheck aria-hidden size={ICON_SIZE.sm} />
              )
            }
            onClick={() => onOrder(option.value)}
          >
            {option.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
