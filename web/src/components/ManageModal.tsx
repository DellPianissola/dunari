import { type ReactNode, useState } from 'react';
import { Modal } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { ICON_SIZE } from '../theme';
import { ModalSteps } from './ModalSteps';

interface Item {
  id: string;
  name: string;
}

interface ListTexts {
  open: string;
  add: string;
  archived: string;
  restore: string;
}

interface ListProps<T extends Item> {
  texts: ListTexts;
  active: T[];
  archived: T[];
  badge(item: T): ReactNode;
  caption?(item: T): string;
  refusal(item: T): string | null;
  onEdit(item: T | null): void;
  onRestore(item: T): void;
}

export function ManageList<T extends Item>({
  texts,
  active,
  archived,
  badge,
  caption,
  refusal,
  onEdit,
  onRestore,
}: ListProps<T>) {
  return (
    <div className="dunari-form">
      <ul className="dunari-plain-rows" aria-label={texts.open}>
        {active.map((item) => {
          const detail = caption?.(item);
          return (
            <li key={item.id}>
              <button type="button" onClick={() => onEdit(item)}>
                {badge(item)}
                {detail ? (
                  <span className="dunari-ledger-name">
                    <strong>{item.name}</strong>
                    <small>{detail}</small>
                  </span>
                ) : (
                  <strong>{item.name}</strong>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="dunari-add" onClick={() => onEdit(null)}>
        <IconPlus aria-hidden size={ICON_SIZE.sm} />
        {texts.add}
      </button>
      {archived.length > 0 && (
        <section aria-label={texts.archived}>
          <p className="dunari-eyebrow">{texts.archived}</p>
          <ul className="dunari-plain-rows">
            {archived.map((item) => {
              const refused = refusal(item);
              return (
                <li key={item.id}>
                  <span>
                    {badge(item)}
                    <span className="dunari-ledger-name">
                      <strong>{item.name}</strong>
                      {refused && <small>{refused}</small>}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="dunari-link"
                    aria-label={`${texts.restore}: ${item.name}`}
                    disabled={refused !== null}
                    onClick={() => onRestore(item)}
                  >
                    {texts.restore}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

interface ModalProps<T extends Item> {
  opened: boolean;
  onClose(): void;
  titles: { open: string; create: string; edit: string };
  list(onEdit: (item: T | null) => void): ReactNode;
  form(item: T | null, onDone: () => void): ReactNode;
}

export function ManageModal<T extends Item>({
  opened,
  onClose,
  titles,
  list,
  form,
}: ModalProps<T>) {
  const [view, setView] = useState<{ item: T | null } | null>(null);
  const editing = view?.item ? titles.edit : titles.create;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      onExitTransitionEnd={() => setView(null)}
      title={view ? editing : titles.open}
      centered
    >
      <ModalSteps
        step={view ? (view.item?.id ?? 'new') : 'list'}
        depth={view ? 1 : 0}
      >
        {view
          ? form(view.item, () => setView(null))
          : list((item) => setView({ item }))}
      </ModalSteps>
    </Modal>
  );
}
