import {
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Button, Modal, Select, TextInput } from '@mantine/core';
import { IconPlus, IconX } from '@tabler/icons-react';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import {
  addRow,
  buildBulk,
  BULK_TEXTS,
  type BulkRow,
  bulkStatus,
  bulkSummary,
  emptyBulkRow,
  isBlankRow,
  isFull,
  pasteInto,
  removeRow,
  rowsFromPaste,
} from '@dunari/core/lib/bulkEntries';
import { categoryOf, offeredCategories } from '@dunari/core/lib/categories';
import { ENTRY_TEXTS, KIND_OPTIONS } from '@dunari/core/lib/entryForms';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';
import { monthLabel, type YearMonth } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { useListMotion } from '../motion/useListMotion';
import { ICON_SIZE } from '../theme';
import { CategoryIcon, colorOf } from './CategoryIcon';
import { Cents } from './Cents';

interface FormProps {
  month: YearMonth;
  onClose(): void;
}

type Column = 'name' | 'amount' | 'day' | 'parcels';

const MODAL_WIDTH = '72rem';

interface RowProps {
  row: BulkRow;
  index: number;
  missing: string | undefined;
  removable: boolean;
  onChange(patch: Partial<BulkRow>): void;
  onPaste(event: ClipboardEvent): void;
  onRemove(): void;
}

function BulkRowFields({
  row,
  index,
  missing,
  removable,
  onChange,
  onPaste,
  onRemove,
}: RowProps) {
  const { categories, space } = useSpace();
  const shared = isShared(space);
  const line = BULK_TEXTS.row(index + 1);
  const problem = `${row.key}-missing`;
  const parcels = row.kind === 'INSTALLMENT';
  const category = row.categoryId
    ? categoryOf(categories, row.categoryId)
    : undefined;
  return (
    <div className="dunari-bulk-row" data-invalid={missing ? '' : undefined}>
      <TextInput
        aria-label={`${BULK_TEXTS.name}, ${line}`}
        placeholder={ENTRY_TEXTS.expensePlaceholder}
        data-cell={`${index}:name`}
        data-autofocus={index === 0 ? true : undefined}
        value={row.name}
        onChange={(event) => onChange({ name: event.currentTarget.value })}
        error={Boolean(missing)}
        aria-errormessage={missing ? problem : undefined}
        onPaste={onPaste}
      />
      <TextInput
        aria-label={`${BULK_TEXTS.amount}, ${line}`}
        inputMode="decimal"
        placeholder={ENTRY_TEXTS.amountPlaceholder}
        data-cell={`${index}:amount`}
        value={row.amount}
        onChange={(event) => onChange({ amount: event.currentTarget.value })}
      />
      <Select
        aria-label={`${BULK_TEXTS.category}, ${line}`}
        placeholder={BULK_TEXTS.pickCategory}
        searchable
        selectFirstOptionOnChange
        data={offeredCategories(categories, null).map((item) => ({
          value: item.id,
          label: item.name,
        }))}
        value={row.categoryId}
        leftSection={
          category && (
            <span style={{ color: colorOf(category) }}>
              <CategoryIcon category={category} size={ICON_SIZE.sm} />
            </span>
          )
        }
        renderOption={({ option }) => {
          const item = categoryOf(categories, option.value);
          return (
            <span className="dunari-select-category">
              <span style={{ color: colorOf(item) }}>
                <CategoryIcon category={item} size={ICON_SIZE.sm} />
              </span>
              {option.label}
            </span>
          );
        }}
        onChange={(categoryId) => onChange({ categoryId })}
      />
      <TextInput
        aria-label={`${BULK_TEXTS.day}, ${line}`}
        inputMode="numeric"
        placeholder={BULK_TEXTS.blank}
        data-cell={`${index}:day`}
        value={row.day}
        onChange={(event) => onChange({ day: event.currentTarget.value })}
      />
      <Select
        aria-label={`${BULK_TEXTS.kind}, ${line}`}
        data={KIND_OPTIONS}
        allowDeselect={false}
        value={row.kind}
        onChange={(kind) => {
          const picked = KIND_OPTIONS.find((option) => option.value === kind);
          if (picked) onChange({ kind: picked.value });
        }}
      />
      <TextInput
        aria-label={`${BULK_TEXTS.installments}, ${line}`}
        inputMode="numeric"
        placeholder={BULK_TEXTS.blank}
        disabled={!parcels}
        data-cell={`${index}:parcels`}
        value={parcels ? row.installments : ''}
        onChange={(event) =>
          onChange({ installments: event.currentTarget.value })
        }
      />
      {shared && (
        <Select
          aria-label={`${BULK_TEXTS.spentBy}, ${line}`}
          data={spenderOptions(space.members)}
          allowDeselect={false}
          value={row.spentBy}
          onChange={(spentBy) => onChange({ spentBy: spentBy ?? row.spentBy })}
        />
      )}
      <button
        type="button"
        className="dunari-bulk-remove"
        data-cell={`${index}:remove`}
        aria-label={`${BULK_TEXTS.removeRow}, ${line}`}
        disabled={!removable}
        onClick={onRemove}
      >
        <IconX aria-hidden size={ICON_SIZE.sm} />
      </button>
      {missing && (
        <p id={problem} role="alert" className="dunari-bulk-missing">
          {missing}
        </p>
      )}
    </div>
  );
}

const isRemovable = (rows: BulkRow[], index: number) =>
  rows.length > 1 || !isBlankRow(rows[index]);

function BulkForm({ month, onClose }: FormProps) {
  const { categories, space, addExpenses } = useSpace();
  const form = useRef<HTMLFormElement>(null);
  const list = useListMotion<HTMLDivElement>();
  const keys = useRef(0);
  const wanted = useRef<string | null>(null);
  const newKey = () => `row-${(keys.current += 1)}`;
  const [rows, setRows] = useState<BulkRow[]>(() => [emptyBulkRow('row-0')]);
  const [tried, setTried] = useState(false);
  const shared = isShared(space);
  const build = buildBulk(rows, month);
  const status = bulkStatus(build);

  const focus = (cell: string) =>
    form.current?.querySelector<HTMLElement>(`[data-cell="${cell}"]`)?.focus();

  useEffect(() => {
    if (!wanted.current) return;
    focus(wanted.current);
    wanted.current = null;
  }, [rows]);

  const change = (key: string, patch: Partial<BulkRow>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );

  function add(column: Column = 'name') {
    wanted.current = `${rows.length}:${column}`;
    setRows((current) => addRow(current, newKey));
  }

  function remove(index: number) {
    const rest = removeRow(rows, rows[index].key, newKey);
    const next = Math.min(index, rest.length - 1);
    wanted.current = `${next}:${isRemovable(rest, next) ? 'remove' : 'name'}`;
    setRows(rest);
  }

  function paste(event: ClipboardEvent, index: number) {
    const pasted = rowsFromPaste(
      event.clipboardData.getData('text'),
      categories,
      newKey,
    );
    if (!pasted) return;
    event.preventDefault();
    setRows((current) => pasteInto(current, index, pasted));
  }

  function step(event: KeyboardEvent<HTMLFormElement>) {
    const target = event.target as HTMLElement;
    if (event.key !== 'Enter' || target.tagName !== 'INPUT') return;
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      form.current?.requestSubmit();
      return;
    }
    const cell = target.dataset.cell;
    if (!cell) return;
    const [index, column] = cell.split(':');
    const next = Number(index) + 1;
    if (next < rows.length) focus(`${next}:${column}`);
    else if (!isBlankRow(rows[Number(index)])) add(column as Column);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (status) {
      setTried(true);
      const wrong = rows.findIndex((row) => build.missing[row.key]);
      focus(`${Math.max(wrong, 0)}:name`);
      return;
    }
    addExpenses(build.entries);
    onClose();
  }

  return (
    <form
      ref={form}
      className="dunari-bulk"
      data-shared={shared ? '' : undefined}
      onSubmit={submit}
      onKeyDown={step}
      noValidate
    >
      <p className="dunari-caption">{BULK_TEXTS.lead}</p>
      <div ref={list} className="dunari-bulk-rows">
        <div aria-hidden className="dunari-bulk-row dunari-bulk-head">
          <span>{BULK_TEXTS.name}</span>
          <span>{BULK_TEXTS.amount}</span>
          <span>{BULK_TEXTS.category}</span>
          <span>{BULK_TEXTS.day}</span>
          <span>{BULK_TEXTS.kind}</span>
          <span>{BULK_TEXTS.installments}</span>
          {shared && <span>{BULK_TEXTS.spentBy}</span>}
          <span />
        </div>
        {rows.map((row, index) => (
          <BulkRowFields
            key={row.key}
            row={row}
            index={index}
            missing={tried ? build.missing[row.key] : undefined}
            removable={isRemovable(rows, index)}
            onChange={(patch) => change(row.key, patch)}
            onPaste={(event) => paste(event, index)}
            onRemove={() => remove(index)}
          />
        ))}
        <button
          type="button"
          className="dunari-add"
          disabled={isFull(rows)}
          onClick={() => add()}
        >
          <IconPlus aria-hidden size={ICON_SIZE.sm} />
          {BULK_TEXTS.addRow}
        </button>
        {isFull(rows) && <p className="dunari-caption">{BULK_TEXTS.full}</p>}
        {rows.some((row) => row.kind === 'INSTALLMENT') && (
          <p className="dunari-caption">{BULK_TEXTS.plan}</p>
        )}
      </div>

      <div className="dunari-modal-footer">
        <p className="dunari-bulk-total">
          {bulkSummary(build.filled)}
          <strong>
            <Cents value={build.totalCents} />
          </strong>
        </p>
        <Button variant="default" onClick={onClose}>
          {ACCOUNT_TEXTS.cancel}
        </Button>
        <Button type="submit" disabled={build.filled === 0}>
          {tried && status
            ? status
            : `${BULK_TEXTS.save} ${bulkSummary(build.filled)}`}
        </Button>
      </div>
    </form>
  );
}

interface Props extends FormProps {
  opened: boolean;
  turn: number;
}

export function BulkExpensesModal({ opened, turn, ...form }: Props) {
  return (
    <Modal
      opened={opened}
      onClose={form.onClose}
      title={`${BULK_TEXTS.title} · ${monthLabel(form.month)}`}
      size={MODAL_WIDTH}
      centered
    >
      <BulkForm key={turn} {...form} />
    </Modal>
  );
}
