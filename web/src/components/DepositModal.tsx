import { type FormEvent, useState } from 'react';
import { Button, Modal, TextInput } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import type { ObjectiveView } from '@dunari/contracts/ledger';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import { monthLabel, type YearMonth } from '@dunari/core/lib/month';
import {
  buildDeposit,
  OBJECTIVE_TEXTS,
  objectiveRows,
} from '@dunari/core/lib/objectives';
import { useMoney } from '@dunari/core/sync/hiddenValues';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { ICON_SIZE } from '../theme';
import { Form } from './Form';

interface FormProps {
  objective: ObjectiveView;
  month: YearMonth;
  onClose(): void;
}

function DepositForm({ objective, month, onClose }: FormProps) {
  const { deposits, addDeposit, removeDeposit } = useSpace();
  const money = useMoney();
  const [amount, setAmount] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const built = buildDeposit(amount, objective.id, month);
  const [row] = objectiveRows([objective], deposits);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!('fields' in built)) return;
    addDeposit(built.fields);
    onClose();
  }

  return (
    <Form onSubmit={submit}>
      <TextInput
        label={OBJECTIVE_TEXTS.depositAmount}
        description={`${OBJECTIVE_TEXTS.depositMonth} ${monthLabel(month)}`}
        inputMode="decimal"
        placeholder={ENTRY_TEXTS.amountPlaceholder}
        leftSection={ENTRY_TEXTS.currency}
        size="md"
        data-autofocus
        value={amount}
        onChange={(event) => setAmount(event.currentTarget.value)}
      />
      <section aria-label={OBJECTIVE_TEXTS.deposits}>
        <p className="dunari-eyebrow">{OBJECTIVE_TEXTS.deposits}</p>
        {row.deposits.length === 0 ? (
          <p className="dunari-empty">{OBJECTIVE_TEXTS.noDeposits}</p>
        ) : (
          <ul className="dunari-plain-rows">
            {row.deposits.map((deposit) => {
              const text = `${monthLabel(deposit.month)} · ${money(deposit.amountCents)}`;
              return (
                <li key={deposit.id}>
                  <span>{text}</span>
                  {confirming === deposit.id ? (
                    <Button
                      size="compact-sm"
                      color="red"
                      autoFocus
                      aria-label={`${OBJECTIVE_TEXTS.confirmRemove}: ${text}`}
                      onClick={() => removeDeposit(deposit.id)}
                      onBlur={() => setConfirming(null)}
                    >
                      {OBJECTIVE_TEXTS.confirmRemove}
                    </Button>
                  ) : (
                    <button
                      type="button"
                      className="dunari-bulk-remove"
                      aria-label={`${OBJECTIVE_TEXTS.removeDeposit}: ${text}`}
                      onClick={() => setConfirming(deposit.id)}
                    >
                      <IconX aria-hidden size={ICON_SIZE.sm} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <div className="dunari-modal-footer">
        <Button variant="default" onClick={onClose}>
          {ACCOUNT_TEXTS.cancel}
        </Button>
        <Button type="submit" disabled={'missing' in built}>
          {'missing' in built ? built.missing : OBJECTIVE_TEXTS.saveDeposit}
        </Button>
      </div>
    </Form>
  );
}

interface Props {
  opened: boolean;
  turn: number;
  objective: ObjectiveView | null;
  month: YearMonth;
  onClose(): void;
}

export function DepositModal({ opened, turn, objective, ...form }: Props) {
  return (
    <Modal
      opened={opened}
      onClose={form.onClose}
      title={`${OBJECTIVE_TEXTS.deposits} · ${objective?.name ?? ''}`}
      centered
    >
      {objective && <DepositForm key={turn} objective={objective} {...form} />}
    </Modal>
  );
}
