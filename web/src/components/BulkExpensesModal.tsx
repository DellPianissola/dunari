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
  bulkSaveLabel,
  emptyBulkRow,
  isBlankRow,
  isFull,
  pasteInto,
  removeRow,
  rowsFromPaste,
  SIDE_OPTIONS,
  sideCount,
  usedSides,
} from '@dunari/core/lib/bulkEntries';
import { STATEMENT_LIMITS } from '@dunari/core/lib/limits';
import {
  importStatement,
  STATEMENT_TEXTS,
  statementFile,
} from '@dunari/core/lib/statement';
import { categoryOf, offeredCategories } from '@dunari/core/lib/categories';
import { ENTRY_TEXTS, KIND_OPTIONS } from '@dunari/core/lib/entryForms';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';
import { monthLabel, type YearMonth } from '@dunari/core/lib/month';
import { activeMethods } from '@dunari/core/lib/paymentMethods';
import { plainText } from '@dunari/core/lib/text';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { useListMotion } from '../motion/useListMotion';
import { ICON_SIZE } from '../theme';
import { type Column, enterCell, moveOnKey } from './bulkKeys';
import { CategoryIcon, colorOf } from './CategoryIcon';
import { Cents } from './Cents';
import { useEntryTarget } from './entryTarget';
import { Info } from './Info';
import {
  CREATE,
  type CreateKind,
  type Creating,
  newName,
} from '@dunari/core/lib/quickCreate';
import {
  CREATE_MARK,
  CreateOption,
  keepingCreate,
  QuickCreateModal,
  withCreate,
} from './QuickCreate';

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
  onCreate(creating: Creating): void;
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

const CREATING_LIST = {
  ...TYPED_LIST,
  filter: keepingCreate(startingFirst),
} as const;

interface RowProps {
  row: BulkRow;
  index: number;
  missing: string | undefined;
  removable: boolean;
  onChange(key: string, patch: Partial<BulkRow>): void;
  onCreate(key: string, kind: CreateKind, name: string): void;
  onPaste(event: ClipboardEvent, index: number): void;
  onRemove(index: number): void;
}

const BulkRowFields = memo(function BulkRowFields({
  row,
  index,
  missing,
  removable,
  onChange,
  onCreate,
  onPaste,
  onRemove,
}: RowProps) {
  const set = (patch: Partial<BulkRow>) => onChange(row.key, patch);
  const typed = useRef({ category: '', paymentMethod: '' });
  const { categories, paymentMethods, space } = useSpace();
  const shared = isShared(space);
  const methodOptions = withCreate(
    'paymentMethod',
    activeMethods(paymentMethods).map(({ id, name }) => ({
      value: id,
      label: name,
    })),
  );
  const categoryOptions = withCreate(
    'category',
    offeredCategories(categories, null).map(({ id, name }) => ({
      value: id,
      label: name,
    })),
  );
  const pick = (
    kind: CreateKind,
    options: ComboboxItem[],
    id: string | null,
  ) =>
    id === CREATE
      ? onCreate(
          row.key,
          kind,
          newName(
            typed.current[kind],
            options.map((option) => option.label),
          ),
        )
      : set(kind === 'category' ? { categoryId: id } : { paidWithId: id });
  const line = BULK_TEXTS.row(index + 1);
  const problem = `${row.key}-missing`;
  const income = row.side === 'income';
  const parcels = !income && row.kind === 'INSTALLMENT';
  const category = row.categoryId
    ? categoryOf(categories, row.categoryId)
    : undefined;
  return (
    <div className="dunari-bulk-row" data-invalid={missing ? '' : undefined}>
      <Select
        aria-label={`${BULK_TEXTS.side}, ${line}`}
        {...TYPED_LIST}
        openOnFocus={false}
        data-cell={`${index}:side`}
        data={SIDE_OPTIONS}
        value={row.side}
        onChange={(side) => {
          const picked = SIDE_OPTIONS.find((option) => option.value === side);
          if (picked) set({ side: picked.value });
        }}
      />
      <TextInput
        aria-label={`${BULK_TEXTS.name}, ${line}`}
        placeholder={
          income
            ? ENTRY_TEXTS.incomePlaceholder
            : ENTRY_TEXTS.expensePlaceholder
        }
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
        {...CREATING_LIST}
        openOnFocus={!row.categoryId}
        disabled={income}
        data-cell={`${index}:category`}
        data={categoryOptions}
        value={income ? null : row.categoryId}
        onSearchChange={(search) => {
          typed.current.category = search;
        }}
        leftSection={
          category && (
            <span style={{ color: colorOf(category) }}>
              <CategoryIcon category={category} size={ICON_SIZE.sm} />
            </span>
          )
        }
        renderOption={({ option }) => {
          if (option.value === CREATE) {
            return <CreateOption label={option.label} />;
          }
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
        onChange={(id) => pick('category', categoryOptions, id)}
      />
      <TextInput
        aria-label={`${BULK_TEXTS.day}, ${line}`}
        inputMode="numeric"
        placeholder={BULK_TEXTS.blank}
        disabled={income}
        data-cell={`${index}:day`}
        value={income ? '' : row.day}
        onChange={(event) => set({ day: event.currentTarget.value })}
      />
      <Select
        aria-label={`${BULK_TEXTS.kind}, ${line}`}
        {...TYPED_LIST}
        openOnFocus={false}
        disabled={income}
        data-cell={`${index}:kind`}
        data={KIND_OPTIONS}
        value={income ? null : row.kind}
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
      <Select
        aria-label={`${BULK_TEXTS.paidWith}, ${line}`}
        placeholder={BULK_TEXTS.blank}
        {...CREATING_LIST}
        allowDeselect
        clearable
        openOnFocus={false}
        disabled={income}
        data-cell={`${index}:paid`}
        data={methodOptions}
        value={income ? null : row.paidWithId}
        onSearchChange={(search) => {
          typed.current.paymentMethod = search;
        }}
        renderOption={({ option }) =>
          option.value === CREATE ? (
            <CreateOption label={option.label} />
          ) : (
            option.label
          )
        }
        onChange={(id) => pick('paymentMethod', methodOptions, id)}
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
  onCreate,
  onClose,
}: FormProps) {
  const { categories, paymentMethods, expenses, incomes, space, addEntries } =
    useSpace();
  const [imported, setImported] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const list = useListMotion<HTMLDivElement>();
  const keys = useRef(0);
  const wanted = useRef<{ row: number; column: Column } | null>(null);
  const newKey = useCallback(() => `row-${(keys.current += 1)}`, []);
  const [rows, setRows] = useState<BulkRow[]>(() => [emptyBulkRow('row-0')]);
  const [tried, setTried] = useState(false);
  const shared = isShared(space);
  const build = buildBulk(rows, month, paymentMethods);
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

  const create = useCallback(
    (key: string, kind: CreateKind, name: string) =>
      onCreate({
        kind,
        name,
        done: (id) =>
          change(
            key,
            kind === 'category' ? { categoryId: id } : { paidWithId: id },
          ),
      }),
    [onCreate, change],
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

  async function pickStatement(file: File | undefined) {
    if (!file) return;
    const found = await importStatement(await statementFile(file), {
      month,
      categories,
      expenses,
      incomes,
      newKey,
      rows: latest.current,
    });
    setImported(found.note);
    if (found.rows) setRows(found.rows);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (status) {
      setTried(true);
      const wrong = rows.findIndex((row) => build.missing[row.key]);
      if (form.current) enterCell(form.current, Math.max(wrong, 0), 'name');
      return;
    }
    addEntries(build.entries, build.incomes);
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
          leavesGrid: CREATE_MARK,
          isBlank: (row) => isBlankRow(rows[row]),
          add,
        })
      }
      noValidate
    >
      <div className="dunari-bulk-tools">
        <div className="dunari-explained">
          <span className="dunari-form-label">{BULK_TEXTS.keys}</span>
          <Info about={BULK_TEXTS.keys} text={BULK_TEXTS.keysHint} />
        </div>
        <div className="dunari-explained">
          <button
            type="button"
            className="dunari-link"
            onClick={() => picker.current?.click()}
          >
            {STATEMENT_TEXTS.open}
          </button>
          <input
            ref={picker}
            hidden
            type="file"
            aria-label={STATEMENT_TEXTS.open}
            accept={STATEMENT_LIMITS.extensions.join(',')}
            onChange={(event) => {
              const [file] = event.currentTarget.files ?? [];
              event.currentTarget.value = '';
              void pickStatement(file);
            }}
          />
          <Info about={STATEMENT_TEXTS.open} text={STATEMENT_TEXTS.hint} />
        </div>
      </div>
      <div ref={list} className="dunari-bulk-rows">
        <div aria-hidden className="dunari-bulk-row dunari-bulk-head">
          <span>{BULK_TEXTS.side}</span>
          <span>{BULK_TEXTS.name}</span>
          <span>{BULK_TEXTS.amount}</span>
          <span>{BULK_TEXTS.category}</span>
          <span>{BULK_TEXTS.day}</span>
          <span>{BULK_TEXTS.kind}</span>
          <span>{BULK_TEXTS.installments}</span>
          <span>{BULK_TEXTS.paidWith}</span>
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
            onCreate={create}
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
        {build.moved && (
          <p className="dunari-caption">{BULK_TEXTS.statement}</p>
        )}
        {imported && (
          <p role="status" className="dunari-caption">
            {imported}
          </p>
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
          {(usedSides(build).length > 0
            ? usedSides(build)
            : [SIDE_OPTIONS[0].value]
          ).map((side) => (
            <p key={side} className="dunari-bulk-total">
              {sideCount(side, build.sides[side].count)}
              <strong>
                <Cents value={build.sides[side].cents} />
              </strong>
            </p>
          ))}
          <Button variant="default" data-stop="cancel" onClick={onAsk}>
            {ACCOUNT_TEXTS.cancel}
          </Button>
          <Button
            type="submit"
            data-stop="launch"
            disabled={build.filled === 0}
          >
            {tried && status ? status : bulkSaveLabel(build)}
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
  const creating = useEntryTarget<Creating>();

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
      onClose={() => {
        if (creating.read().opened) return;
        (leaving ? stay : ask)();
      }}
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
        onCreate={creating.open}
        onClose={onClose}
      />
      <QuickCreateModal target={creating} />
    </Modal>
  );
}
