import { type RefObject, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  addRow,
  buildBulk,
  BULK_TEXTS,
  type BulkRow,
  changeRow,
  bulkStatus,
  bulkSaveLabel,
  bulkTotals,
  emptyBulkRow,
  isBlankRow,
  isFull,
  removeRow,
} from '@dunari/core/lib/bulkEntries';
import { monthLabel, type YearMonth } from '@dunari/core/lib/month';
import { importStatement, STATEMENT_TEXTS } from '@dunari/core/lib/statement';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { pickStatement } from '../statementFile';
import { SPACING } from '../theme/theme';
import { BulkLine } from './BulkLine';
import { Button } from './Button';
import { MutedLine } from './Card';
import { EntrySheet } from './EntrySheet';
import { FieldCell, FieldRow } from './FieldRow';
import { Flow } from './Flow';
import { InfoButton } from './InfoButton';
import { type Pending, useQuickCreate } from './QuickCreate';
import { SheetBody, SheetFooter } from './Sheet';
import { Slide } from './Slide';

const FIRST_KEY = 'row-0';
const BEHIND = '0';
const AHEAD = '1';

interface Draft {
  rows: BulkRow[];
  open: string | null;
  keys: number;
  tried: boolean;
  imported: string | null;
}

interface Props {
  visible: boolean;
  month: YearMonth;
  onClose: () => void;
}

export function BulkSheet({ visible, month, onClose }: Props) {
  const typedRef = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const create = useQuickCreate<Draft>(
    visible,
    `${BULK_TEXTS.title} · ${monthLabel(month)}`,
  );
  const leave = () => {
    setLeaving(false);
    onClose();
  };

  return (
    <EntrySheet
      visible={visible}
      {...create.sheet}
      targetId={null}
      onClose={() => {
        if (create.sheet.onBack) return create.sheet.onBack();
        return typedRef.current && !leaving ? setLeaving(true) : leave();
      }}
    >
      {create.form ?? (
        <BulkForm
          month={month}
          draft={create.draft}
          onCreate={create.open}
          typedRef={typedRef}
          leaving={leaving}
          onStay={() => setLeaving(false)}
          onLeave={leave}
        />
      )}
    </EntrySheet>
  );
}

interface FormProps {
  month: YearMonth;
  draft: Draft | null;
  onCreate: (pending: Pending<Draft>) => void;
  typedRef: RefObject<boolean>;
  leaving: boolean;
  onStay: () => void;
  onLeave: () => void;
}

function BulkForm({
  month,
  draft,
  onCreate,
  typedRef,
  leaving,
  onStay,
  onLeave,
}: FormProps) {
  const { categories, expenses, incomes, paymentMethods, addEntries } =
    useSpace();
  const keys = useRef(draft?.keys ?? 0);
  const newKey = () => `row-${(keys.current += 1)}`;
  const [rows, setRows] = useState<BulkRow[]>(
    () => draft?.rows ?? [emptyBulkRow(FIRST_KEY)],
  );
  const [open, setOpen] = useState(draft ? draft.open : FIRST_KEY);
  const [closed, setClosed] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const [tried, setTried] = useState(draft?.tried ?? false);
  const [imported, setImported] = useState(draft?.imported ?? null);
  const [reading, setReading] = useState(false);
  const build = buildBulk(rows, month, paymentMethods);
  const status = bulkStatus(build);

  useEffect(() => {
    typedRef.current = build.filled > 0;
  }, [typedRef, build.filled]);

  function show(key: string | null) {
    setAdded(null);
    setClosed(open);
    setOpen(key);
  }

  const change = (key: string, patch: Partial<BulkRow>) =>
    setRows((current) => changeRow(current, key, patch));

  function add() {
    const next = addRow(rows, newKey);
    setRows(next);
    const { key } = next[next.length - 1];
    show(key);
    setAdded(key);
  }

  function remove(key: string) {
    const next = removeRow(rows, key, newKey);
    setRows(next);
    show(next.length === 1 ? next[0].key : null);
  }

  async function bring() {
    setReading(true);
    const picked = await pickStatement().finally(() => setReading(false));
    if (!picked) return;
    const found = await importStatement(picked, {
      month,
      categories,
      expenses,
      incomes,
      newKey,
      rows,
    });
    setImported(found.note);
    if (!found.rows) return;
    const had = new Set(rows.map(({ key }) => key));
    const fresh = found.rows.filter(({ key }) => !had.has(key));
    setRows(found.rows);
    show(
      (
        fresh.find(
          ({ side, categoryId }) => side === 'expense' && !categoryId,
        ) ?? fresh[0]
      ).key,
    );
  }

  function submit() {
    if (status) {
      setTried(true);
      const wrong = rows.find((row) => build.missing[row.key]);
      if (wrong) show(wrong.key);
      return;
    }
    addEntries(build.entries, build.incomes);
    onLeave();
  }

  return (
    <>
      <SheetBody>
        <View style={styles.tools}>
          <Button
            label={STATEMENT_TEXTS.open}
            onPress={() => void bring()}
            busy={reading}
            variant="quiet"
            icon="file-import-outline"
          />
          <InfoButton
            about={STATEMENT_TEXTS.open}
            text={STATEMENT_TEXTS.hint}
          />
        </View>
        {imported ? (
          <View accessibilityLiveRegion="polite">
            <MutedLine text={imported} />
          </View>
        ) : null}
        <View style={styles.rows}>
          <Flow shape={`${tried}:${rows.map(({ side }) => side).join()}`}>
            {rows.map((row, index) => {
              const alone = rows.length === 1;
              const opened = alone || row.key === open;
              return (
                <BulkLine
                  key={row.key}
                  row={row}
                  line={BULK_TEXTS.row(index + 1)}
                  missing={tried ? build.missing[row.key] : undefined}
                  alone={alone}
                  opened={opened}
                  mounted={opened || row.key === closed}
                  autoFocus={row.key === added}
                  onToggle={() => show(opened ? null : row.key)}
                  onChange={(patch) => change(row.key, patch)}
                  onRemove={() => remove(row.key)}
                  onCreate={(kind, patch) =>
                    onCreate({
                      kind,
                      draft: {
                        rows,
                        open,
                        keys: keys.current,
                        tried,
                        imported,
                      },
                      filled: (kept, id) => ({
                        ...kept,
                        rows: changeRow(kept.rows, row.key, patch(id)),
                      }),
                    })
                  }
                />
              );
            })}
          </Flow>
        </View>
        {build.moved ? <MutedLine text={BULK_TEXTS.statement} /> : null}
        {isFull(rows) ? <MutedLine text={BULK_TEXTS.full} /> : null}
      </SheetBody>
      <Slide order={leaving ? AHEAD : BEHIND}>
        {leaving ? (
          <SheetFooter>
            <MutedLine text={BULK_TEXTS.leaveHint} />
            <FieldRow>
              <FieldCell>
                <Button
                  label={BULK_TEXTS.leave}
                  onPress={onLeave}
                  variant="danger"
                />
              </FieldCell>
              <FieldCell>
                <Button label={BULK_TEXTS.stay} onPress={onStay} />
              </FieldCell>
            </FieldRow>
          </SheetFooter>
        ) : (
          <SheetFooter>
            {rows.length > 1 ? <MutedLine text={bulkTotals(build)} /> : null}
            <FieldRow>
              <Button
                label={BULK_TEXTS.addShort}
                accessibilityLabel={BULK_TEXTS.addRow}
                onPress={add}
                disabled={isFull(rows) || rows.some(isBlankRow)}
                variant="quiet"
                icon="plus"
              />
              <FieldCell>
                <Button
                  label={tried && status ? status : bulkSaveLabel(build)}
                  onPress={submit}
                  disabled={build.filled === 0}
                />
              </FieldCell>
            </FieldRow>
          </SheetFooter>
        )}
      </Slide>
    </>
  );
}

const styles = StyleSheet.create({
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[3],
  },
  rows: {
    gap: SPACING[3],
  },
});
