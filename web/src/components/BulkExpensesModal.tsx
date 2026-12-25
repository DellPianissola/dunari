import {
  type ClipboardEvent,
  type FormEvent,
  type RefObject,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import {
  Button,
  type ComboboxItem,
  Modal,
  type OptionsFilter,
  Select,
  TextInput,
} from '@mantine/core';
import { IconPlus, IconX } from '@tabler/icons-react';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import {
  addRow,
  buildBulk,
  BULK_TEXTS,
  type BulkRow,
  changeRow,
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
import { plainText } from '@dunari/core/lib/text';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { useListMotion } from '../motion/useListMotion';
import { ICON_SIZE } from '../theme';
import { type Column, enterCell, moveOnKey } from './bulkKeys';
import { CategoryIcon, colorOf } from './CategoryIcon';
import { Cents } from './Cents';
import { Info } from './Info';

interface Props {
  opened: boolean;
  turn: number;
  month: YearMonth;
  onClose(): void;
}

interface FormProps {
  month: YearMonth;
  typed: RefObject<boolean>;
  leaving: boolean;
  onAsk(): void;
  onStay(): void;
  onClose(): void;
}

const MODAL_WIDTH = '72rem';

const startingFirst: OptionsFilter = ({ options, search }) => {
  const typed = plainText(search);
  const place = (item: ComboboxItem) => plainText(item.label).indexOf(typed);
  const found = (options as ComboboxItem[]).filter((item) => place(item) >= 0);
  return [
    ...found.filter((item) => place(item) === 0),
    ...found.filter((item) => place(item) > 0),
  ];
};

const TYPED_LIST = {
  searchable: true,
  selectFirstOptionOnChange: true,
  allowDeselect: false,
  filter: startingFirst,
} as const;

interface RowProps {
  row: BulkRow;
  index: number;
  missing: string | undefined;
  removable: boolean;
  onChange(key: string, patch: Partial<BulkRow>): void;
  onPaste(event: ClipboardEvent, index: number): void;
  onRemove(index: number): void;
}

const BulkRowFields = memo(function BulkRowFields({
  row,
  index,
  missing,
  removable,
  onChange,
  onPaste,
  onRemove,
}: RowProps) {
  const set = (patch: Partial<BulkRow>) => onChange(row.key, patch);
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
        onChange={(event) => set({ name: event.currentTarget.value })}
        error={Boolean(missing)}
        aria-errormessage={missing ? problem : undefined}
        onPaste={(event) => onPaste(event, index)}
      />
      <TextInput
        aria-label={`${BULK_TEXTS.amount}, ${line}`}
        inputMode="decimal"
        placeholder={ENTRY_TEXTS.amountPlaceholder}
        data-cell={`${index}:amount`}
        value={row.amount}
        onChange={(event) => set({ amount: event.currentTarget.value })}
      />
      <Select
        aria-label={`${BULK_TEXTS.category}, ${line}`}
        placeholder={BULK_TEXTS.pickCategory}
        {...TYPED_LIST}
        openOnFocus={!row.categoryId}
        data-cell={`${index}:category`}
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
        onChange={(categoryId) => set({ categoryId })}
      />
      <TextInput
        aria-label={`${BULK_TEXTS.day}, ${line}`}
        inputMode="numeric"
        placeholder={BULK_TEXTS.blank}
        data-cell={`${index}:day`}
        value={row.day}
        onChange={(event) => set({ day: event.currentTarget.value })}
      />
      <Select
        aria-label={`${BULK_TEXTS.kind}, ${line}`}
        {...TYPED_LIST}
        openOnFocus={false}
        data-cell={`${index}:kind`}
        data={KIND_OPTIONS}
        value={row.kind}
        onChange={(kind) => {
          const picked = KIND_OPTIONS.find((option) => option.value === kind);
          if (picked) set({ kind: picked.value });
        }}
      />
      <TextInput
        aria-label={`${BULK_TEXTS.installments}, ${line}`}
        inputMode="numeric"
        placeholder={BULK_TEXTS.blank}
        disabled={!parcels}
        data-cell={`${index}:parcels`}
        value={parcels ? row.installments : ''}
        onChange={(event) => set({ installments: event.currentTarget.value })}
      />
      {shared && (
        <Select
          aria-label={`${BULK_TEXTS.spentBy}, ${line}`}
          {...TYPED_LIST}
          openOnFocus={false}
          data-cell={`${index}:who`}
          data={spenderOptions(space.members)}
          value={row.spentBy}
          onChange={(spentBy) => set({ spentBy: spentBy ?? row.spentBy })}
        />
      )}
      <button
        type="button"
        className="dunari-bulk-remove"
        data-cell={`${index}:remove`}
        aria-label={`${BULK_TEXTS.removeRow}, ${line}`}
        disabled={!removable}
        tabIndex={-1}
        onClick={() => onRemove(index)}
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
});

const isRemovable = (rows: BulkRow[], index: number) =>
  rows.length > 1 || !isBlankRow(rows[index]);

function BulkForm({
  month,
  typed,
  leaving,
  onAsk,
  onStay,
  onClose,
}: FormProps) {
  const { categories, space, addExpenses } = useSpace();
  const form = useRef<HTMLFormElement>(null);
  const list = useListMotion<HTMLDivElement>();
  const keys = useRef(0);
  const wanted = useRef<{ row: number; column: Column } | null>(null);
  const newKey = useCallback(() => `row-${(keys.current += 1)}`, []);
  const [rows, setRows] = useState<BulkRow[]>(() => [emptyBulkRow('row-0')]);
  const [tried, setTried] = useState(false);
  const shared = isShared(space);
  const build = buildBulk(rows, month);
  const status = bulkStatus(build);

  useEffect(() => {
    typed.current = build.filled > 0;
  }, [typed, build.filled]);

  const latest = useRef(rows);
  useLayoutEffect(() => {
    latest.current = rows;
  }, [rows]);

  useEffect(() => {
    if (!wanted.current || !form.current) return;
    enterCell(form.current, wanted.current.row, wanted.current.column);
    wanted.current = null;
  }, [rows]);

  const change = useCallback(
    (key: string, patch: Partial<BulkRow>) =>
      setRows((current) => changeRow(current, key, patch)),
    [],
  );

  function add(column: Column = 'name') {
    wanted.current = { row: rows.length, column };
    setRows((current) => addRow(current, newKey));
  }

  const remove = useCallback(
    (index: number) => {
      const current = latest.current;
      const rest = removeRow(current, current[index].key, newKey);
      const next = Math.min(index, rest.length - 1);
      wanted.current = {
        row: next,
        column: isRemovable(rest, next) ? 'remove' : 'name',
      };
      setRows(rest);
    },
    [newKey],
  );

  const paste = useCallback(
    (event: ClipboardEvent, index: number) => {
      const pasted = rowsFromPaste(
        event.clipboardData.getData('text'),
        categories,
        newKey,
      );
      if (!pasted) return;
      event.preventDefault();
      setRows((current) => pasteInto(current, index, pasted));
    },
    [categories, newKey],
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    if (status) {
      setTried(true);
      const wrong = rows.findIndex((row) => build.missing[row.key]);
      if (form.current) enterCell(form.current, Math.max(wrong, 0), 'name');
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
      onKeyDownCapture={(event) =>
        moveOnKey(event, {
          form: event.currentTarget,
          rowCount: rows.length,
          full: isFull(rows),
          isBlank: (row) => isBlankRow(rows[row]),
          add,
        })
      }
      noValidate
    >
      <div className="dunari-explained">
        <span className="dunari-form-label">{BULK_TEXTS.keys}</span>
        <Info about={BULK_TEXTS.keys} text={BULK_TEXTS.keysHint} />
      </div>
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
            onChange={change}
            onPaste={paste}
            onRemove={remove}
          />
        ))}
        <button
          type="button"
          className="dunari-add"
          data-stop="add"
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

      {leaving ? (
        <>
          <p role="alert" className="dunari-confirm-text">
            {BULK_TEXTS.leaveHint}
          </p>
          <div className="dunari-modal-footer">
            <Button key="leave" color="red" data-stop="leave" onClick={onClose}>
              {BULK_TEXTS.leave}
            </Button>
            <Button key="stay" autoFocus data-stop="stay" onClick={onStay}>
              {BULK_TEXTS.stay}
            </Button>
          </div>
        </>
      ) : (
        <div className="dunari-modal-footer">
          <p className="dunari-bulk-total">
            {bulkSummary(build.filled)}
            <strong>
              <Cents value={build.totalCents} />
            </strong>
          </p>
          <Button variant="default" data-stop="cancel" onClick={onAsk}>
            {ACCOUNT_TEXTS.cancel}
          </Button>
          <Button
            type="submit"
            data-stop="launch"
            disabled={build.filled === 0}
          >
            {tried && status
              ? status
              : `${BULK_TEXTS.save} ${bulkSummary(build.filled)}`}
          </Button>
        </div>
      )}
    </form>
  );
}

export function BulkExpensesModal({ opened, turn, month, onClose }: Props) {
  const typed = useRef(false);
  const left = useRef<HTMLElement | null>(null);
  const [askedTurn, setAskedTurn] = useState<number | null>(null);
  const leaving = askedTurn === turn;

  function ask() {
    if (!typed.current) return onClose();
    left.current = document.activeElement as HTMLElement | null;
    setAskedTurn(turn);
  }

  function stay() {
    flushSync(() => setAskedTurn(null));
    left.current?.focus();
  }

  return (
    <Modal
      opened={opened}
      onClose={leaving ? stay : ask}
      title={`${BULK_TEXTS.title} · ${monthLabel(month)}`}
      size={MODAL_WIDTH}
      centered
    >
      <BulkForm
        key={turn}
        month={month}
        typed={typed}
        leaving={leaving}
        onAsk={ask}
        onStay={stay}
        onClose={onClose}
      />
    </Modal>
  );
}
