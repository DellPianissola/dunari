import { type FormEvent, useState } from 'react';
import { Modal, Select, TextInput } from '@mantine/core';
import type { ExpenseView } from '@dunari/contracts/ledger';
import { offeredCategories } from '@dunari/core/lib/categories';
import {
  amountLabel,
  asksFirstInstallment,
  buildExpense,
  dayLabel,
  dayOptions,
  ENTRY_TEXTS,
  type ExpenseFormValues,
  expenseFormOf,
  KIND_OPTIONS,
  statementNote,
} from '@dunari/core/lib/entryForms';
import type { YearMonth } from '@dunari/core/lib/month';
import { offeredMethods, PAYMENT_TEXTS } from '@dunari/core/lib/paymentMethods';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { categoryChoices } from './CategoryIcon';
import {
  AmountInput,
  ChoiceGroup,
  EntryFooter,
  NameInput,
  SpenderChoices,
} from './EntryFormParts';
import { useEntryTarget } from './entryTarget';
import { CREATE, type Creating } from '@dunari/core/lib/quickCreate';
import { CreateOption, QuickCreateModal, withCreate } from './QuickCreate';
import { Segmented } from './Segmented';
import { Form, FormRow } from './Form';

interface FormProps {
  month: YearMonth;
  expense: ExpenseView;
  onCreate(creating: Creating): void;
  onClose(): void;
}

function ExpenseForm({ month, expense, onCreate, onClose }: FormProps) {
  const { categories, paymentMethods, space, saveExpense, removeExpense } =
    useSpace();
  const [values, setValues] = useState<ExpenseFormValues>(() =>
    expenseFormOf(expense),
  );
  const built = buildExpense(values, month, expense, paymentMethods);
  const missing = 'missing' in built ? built.missing : null;
  const note = statementNote(built, month, expense);
  const methods = offeredMethods(paymentMethods, expense.paidWithId ?? null);
  const set = (patch: Partial<ExpenseFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!('fields' in built)) return;
    saveExpense(expense, built.fields, month);
    onClose();
  }

  return (
    <Form onSubmit={submit}>
      <div className="dunari-form-row">
        <AmountInput
          label={amountLabel(values.kind)}
          value={values.amount}
          onChange={(amount) => set({ amount })}
        />
        <NameInput
          placeholder={ENTRY_TEXTS.expensePlaceholder}
          value={values.name}
          onChange={(name) => set({ name })}
        />
      </div>

      <ChoiceGroup
        legend={ENTRY_TEXTS.category}
        options={categoryChoices(
          offeredCategories(categories, expense.categoryId),
        )}
        value={values.categoryId}
        onChange={(categoryId) => set({ categoryId })}
      />

      <SpenderChoices
        legend={ENTRY_TEXTS.spentBy}
        space={space}
        value={values.spentBy}
        onChange={(spentBy) => set({ spentBy })}
      />

      <fieldset>
        <legend>{ENTRY_TEXTS.kind}</legend>
        <Segmented
          label={ENTRY_TEXTS.kind}
          options={KIND_OPTIONS}
          value={values.kind}
          onChange={(kind) => set({ kind })}
        />
      </fieldset>

      {values.kind === 'INSTALLMENT' && (
        <FormRow>
          <TextInput
            label={ENTRY_TEXTS.installments}
            inputMode="numeric"
            value={values.installments}
            onChange={(event) =>
              set({ installments: event.currentTarget.value })
            }
          />
          {asksFirstInstallment(values.kind, expense) && (
            <TextInput
              label={ENTRY_TEXTS.firstInstallment}
              inputMode="numeric"
              value={values.firstInstallment}
              onChange={(event) =>
                set({ firstInstallment: event.currentTarget.value })
              }
            />
          )}
        </FormRow>
      )}
      <FormRow>
        <Select
          label={PAYMENT_TEXTS.paidWith}
          placeholder={ENTRY_TEXTS.optional}
          clearable
          data={withCreate(
            'paymentMethod',
            methods.map(({ id, name }) => ({ value: id, label: name })),
          )}
          value={values.paidWithId}
          renderOption={({ option }) =>
            option.value === CREATE ? (
              <CreateOption label={option.label} />
            ) : (
              option.label
            )
          }
          onChange={(paidWithId) =>
            paidWithId === CREATE
              ? onCreate({
                  kind: 'paymentMethod',
                  name: '',
                  done: (id) => set({ paidWithId: id }),
                })
              : set({ paidWithId })
          }
        />
        <Select
          label={dayLabel(paymentMethods, values.paidWithId)}
          placeholder={ENTRY_TEXTS.optional}
          clearable
          allowDeselect
          searchable
          withCheckIcon={false}
          classNames={{ dropdown: 'dunari-day-grid' }}
          data={dayOptions(month, values.kind, values.day)}
          value={values.day.trim() || null}
          onChange={(day) => set({ day: day ?? '' })}
        />
      </FormRow>
      {note && (
        <p role="status" className="dunari-caption">
          {note}
        </p>
      )}

      <EntryFooter
        missing={missing}
        onRemove={() => {
          removeExpense(expense.id);
          onClose();
        }}
      />
    </Form>
  );
}

interface Props {
  opened: boolean;
  turn: number;
  month: YearMonth;
  expense: ExpenseView | null;
  onClose(): void;
}

export function ExpenseModal({ opened, turn, expense, ...form }: Props) {
  const creating = useEntryTarget<Creating>();
  return (
    <Modal
      opened={opened && expense !== null}
      onClose={() => {
        if (!creating.read().opened) form.onClose();
      }}
      title={ENTRY_TEXTS.editExpense}
      size="lg"
      centered
    >
      {expense && (
        <ExpenseForm
          key={turn}
          expense={expense}
          onCreate={creating.open}
          {...form}
        />
      )}
      <QuickCreateModal target={creating} />
    </Modal>
  );
}
