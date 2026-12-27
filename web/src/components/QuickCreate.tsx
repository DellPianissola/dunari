import { type ComboboxItem, Modal, type OptionsFilter } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import {
  CREATE,
  CREATE_TEXTS,
  type CreateKind,
  type Creating,
  createOption,
} from '@dunari/core/lib/quickCreate';
import { ICON_SIZE } from '../theme';
import { CategoryForm } from './CategoriesModal';
import { type EntryTarget, Targeted } from './entryTarget';
import { MethodForm } from './PaymentMethodsModal';

export const CREATE_MARK = 'data-create';

export const withCreate = (
  kind: CreateKind,
  options: ComboboxItem[],
): ComboboxItem[] => [...options, createOption(kind)];

export const keepingCreate =
  (filter: OptionsFilter): OptionsFilter =>
  (input) => {
    const options = input.options as ComboboxItem[];
    return [
      ...filter({
        ...input,
        options: options.filter((option) => option.value !== CREATE),
      }),
      ...options.filter((option) => option.value === CREATE),
    ];
  };

export function CreateOption({ label }: { label: string }) {
  return (
    <span className="dunari-select-category" {...{ [CREATE_MARK]: '' }}>
      <span>
        <IconPlus aria-hidden size={ICON_SIZE.sm} />
      </span>
      {label}
    </span>
  );
}

export function QuickCreateModal({
  target,
}: {
  target: EntryTarget<Creating>;
}) {
  return (
    <Targeted target={target}>
      {({ opened, item, turn }) => {
        const done = (id?: string) => {
          if (id) item?.done(id);
          target.close();
        };
        return (
          <Modal
            opened={opened}
            onClose={target.close}
            title={item ? CREATE_TEXTS[item.kind].title : ''}
            centered
          >
            {item?.kind === 'category' && (
              <CategoryForm
                key={turn}
                category={null}
                name={item.name}
                onDone={done}
              />
            )}
            {item?.kind === 'paymentMethod' && (
              <MethodForm
                key={turn}
                method={null}
                name={item.name}
                onDone={done}
              />
            )}
          </Modal>
        );
      }}
    </Targeted>
  );
}
