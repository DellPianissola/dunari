import { type DragEvent, useMemo, useState } from 'react';
import { Button, Checkbox, Modal, Select, TextInput } from '@mantine/core';
import {
  IconArrowRight,
  IconCircleCheck,
  IconFileSpreadsheet,
} from '@tabler/icons-react';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { offeredCategories } from '@dunari/core/lib/categories';
import { monthOf } from '@dunari/core/lib/month';
import {
  CREATE_CATEGORY,
  IMPORT_TEXTS,
  importCounts,
  importDrafts,
  importSummary,
  importTotal,
  monthSpan,
  resolveChoices,
} from '@dunari/core/lib/sheetImport';
import { planImport } from '@dunari/core/lib/sheetPlan';
import { sheetTemplate, TEMPLATE_FILE } from '@dunari/core/lib/sheetTemplate';
import {
  fileNameYear,
  hasEntries,
  parseSheetYear,
  readSheets,
  type Sheet,
  sheetYear,
} from '@dunari/core/lib/sheetRead';
import { coreConfig } from '@dunari/core/runtime';
import { download } from '../lib/download';
import { writeWorkbook, XLSX_TYPE } from '../lib/xlsxWrite';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { readWorkbook, WORKBOOK_LIMITS } from '../lib/xlsx';
import { ICON_SIZE } from '../theme';
import { Info } from './Info';
import { ModalSteps } from './ModalSteps';
import { Problem } from './Problem';

type Step =
  | { name: 'pick'; problem?: string }
  | { name: 'reading' }
  | { name: 'year'; sheets: Sheet[]; suggested: number | null }
  | { name: 'review'; sheets: Sheet[]; year: number }
  | { name: 'done'; summary: string };

function AskYear({
  suggested,
  onBack,
  onNext,
}: {
  suggested: number | null;
  onBack(): void;
  onNext(year: number): void;
}) {
  const [text, setText] = useState(suggested === null ? '' : String(suggested));
  const year = parseSheetYear(text);
  return (
    <form
      className="dunari-import"
      onSubmit={(event) => {
        event.preventDefault();
        if (year !== null) onNext(year);
      }}
    >
      <TextInput
        label={IMPORT_TEXTS.askYear}
        inputMode="numeric"
        maxLength={4}
        autoFocus
        data-autofocus
        value={text}
        error={
          text !== '' && year === null ? IMPORT_TEXTS.yearInvalid : undefined
        }
        onChange={(event) => setText(event.currentTarget.value)}
      />
      <div className="dunari-modal-footer">
        <Button
          variant="subtle"
          className="dunari-modal-aside"
          onClick={onBack}
        >
          {IMPORT_TEXTS.another}
        </Button>
        <Button type="submit" disabled={year === null}>
          {ACCOUNT_TEXTS.continue}
        </Button>
      </div>
    </form>
  );
}

function Review({
  sheets,
  suggestedYear,
  onBack,
  onDone,
}: {
  sheets: Sheet[];
  suggestedYear: number;
  onBack(): void;
  onDone(summary: string): void;
}) {
  const { categories, expenses, incomes, goals, contributions, applyChanges } =
    useSpace();
  const [yearText, setYearText] = useState(String(suggestedYear));
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [withGoals, setWithGoals] = useState(true);
  const year = parseSheetYear(yearText);
  const plan = useMemo(
    () =>
      planImport(
        readSheets(sheets, year ?? suggestedYear),
        monthOf(new Date()),
      ),
    [sheets, year, suggestedYear],
  );
  const offered = offeredCategories(categories, null);
  const choices = useMemo(
    () => resolveChoices(plan.categories, categories, picked),
    [plan, categories, picked],
  );
  const existing = useMemo(
    () => ({ expenses, incomes, goals, contributions }),
    [expenses, incomes, goals, contributions],
  );
  const counts = useMemo(
    () => importCounts(plan, choices, existing, { withGoals }),
    [plan, choices, existing, withGoals],
  );
  const total = importTotal(counts);

  function confirm() {
    const { drafts } = importDrafts(
      plan,
      choices,
      existing,
      { withGoals },
      () => coreConfig().randomUuid(),
    );
    applyChanges(drafts);
    onDone(importSummary(counts));
  }

  if (plan.months.length === 0) {
    return (
      <div className="dunari-import">
        <p className="dunari-empty">{IMPORT_TEXTS.empty}</p>
        <div className="dunari-modal-footer">
          <Button variant="default" onClick={onBack}>
            {IMPORT_TEXTS.another}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="dunari-import">
      <div className="dunari-import-stats">
        <TextInput
          label={IMPORT_TEXTS.year}
          inputMode="numeric"
          maxLength={4}
          value={yearText}
          error={year === null ? IMPORT_TEXTS.yearInvalid : undefined}
          onChange={(event) => setYearText(event.currentTarget.value)}
        />
        {(
          [
            [IMPORT_TEXTS.expenses, counts.expenses],
            [IMPORT_TEXTS.incomes, counts.incomes],
            [IMPORT_TEXTS.goals, counts.goals],
          ] as const
        ).map(([label, value]) => (
          <p key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </p>
        ))}
        <p>
          <small>{IMPORT_TEXTS.months}</small>
          <strong>{monthSpan(plan.months)}</strong>
        </p>
      </div>

      <section aria-label={IMPORT_TEXTS.categories}>
        <h3>{IMPORT_TEXTS.categories}</h3>
        <p className="dunari-caption">{IMPORT_TEXTS.categoriesLead}</p>
        <ul className="dunari-import-map">
          {plan.categories.map((name) => {
            const choice = choices[name];
            return (
              <li key={name}>
                <span>{name}</span>
                <IconArrowRight aria-hidden size={ICON_SIZE.sm} />
                <Select
                  aria-label={name}
                  data-create={'create' in choice ? '' : undefined}
                  data={[
                    {
                      value: CREATE_CATEGORY,
                      label: IMPORT_TEXTS.createNamed(name),
                    },
                    ...offered.map((item) => ({
                      value: item.id,
                      label: item.name,
                    })),
                  ]}
                  value={'use' in choice ? choice.use : CREATE_CATEGORY}
                  onChange={(value) =>
                    setPicked((current) => ({
                      ...current,
                      [name]: value ?? CREATE_CATEGORY,
                    }))
                  }
                />
              </li>
            );
          })}
        </ul>
      </section>

      {plan.goals.length > 0 && (
        <Checkbox
          label={IMPORT_TEXTS.withGoals}
          checked={withGoals}
          onChange={(event) => setWithGoals(event.currentTarget.checked)}
        />
      )}

      {(counts.duplicates > 0 || plan.skipped > 0) && (
        <ul className="dunari-import-notes">
          {counts.duplicates > 0 && (
            <li>{IMPORT_TEXTS.duplicates(counts.duplicates)}</li>
          )}
          {plan.skipped > 0 && <li>{IMPORT_TEXTS.skipped(plan.skipped)}</li>}
        </ul>
      )}

      <div className="dunari-modal-footer">
        <Button
          variant="subtle"
          className="dunari-modal-aside"
          onClick={onBack}
        >
          {IMPORT_TEXTS.another}
        </Button>
        <Button disabled={total === 0 || year === null} onClick={confirm}>
          {total === 0
            ? IMPORT_TEXTS.nothingNew
            : `${IMPORT_TEXTS.confirm} ${importSummary(counts)}`}
        </Button>
      </div>
    </div>
  );
}

function ImportFlow({ onClose }: { onClose(): void }) {
  const [step, setStep] = useState<Step>({ name: 'pick' });
  const [over, setOver] = useState(false);
  const { categories } = useSpace();

  function downloadTemplate() {
    const names = offeredCategories(categories, null).map(
      (category) => category.name,
    );
    download(writeWorkbook(sheetTemplate(names)), TEMPLATE_FILE, XLSX_TYPE);
  }

  async function read(file: File | undefined) {
    if (!file || step.name === 'reading') return;
    if (file.size > WORKBOOK_LIMITS.fileBytes) {
      setStep({ name: 'pick', problem: IMPORT_TEXTS.unreadable });
      return;
    }
    setStep({ name: 'reading' });
    try {
      const sheets = await readWorkbook(await file.arrayBuffer());
      const dated = sheetYear(sheets);
      if (dated !== null || !hasEntries(sheets)) {
        const year = dated ?? new Date().getFullYear();
        setStep({ name: 'review', sheets, year });
      } else {
        setStep({ name: 'year', sheets, suggested: fileNameYear(file.name) });
      }
    } catch {
      setStep({ name: 'pick', problem: IMPORT_TEXTS.unreadable });
    }
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    void read(event.dataTransfer.files[0]);
  }

  if (step.name === 'year') {
    const { sheets } = step;
    return (
      <ModalSteps step="year" depth={1}>
        <AskYear
          suggested={step.suggested}
          onBack={() => setStep({ name: 'pick' })}
          onNext={(year) => setStep({ name: 'review', sheets, year })}
        />
      </ModalSteps>
    );
  }

  if (step.name === 'review') {
    return (
      <ModalSteps step="review" depth={2}>
        <Review
          sheets={step.sheets}
          suggestedYear={step.year}
          onBack={() => setStep({ name: 'pick' })}
          onDone={(summary) => setStep({ name: 'done', summary })}
        />
      </ModalSteps>
    );
  }

  if (step.name === 'done') {
    return (
      <ModalSteps step="done" depth={3}>
        <div className="dunari-import dunari-import-done">
          <IconCircleCheck aria-hidden size={ICON_SIZE.mark} />
          <h3>{IMPORT_TEXTS.done}</h3>
          <p>{step.summary}</p>
          <p className="dunari-caption">{IMPORT_TEXTS.doneLead}</p>
          <div className="dunari-modal-footer">
            <Button onClick={onClose}>{IMPORT_TEXTS.close}</Button>
          </div>
        </div>
      </ModalSteps>
    );
  }

  return (
    <ModalSteps step="pick" depth={0}>
      <div className="dunari-import">
        <label
          className="dunari-drop"
          data-over={over ? '' : undefined}
          data-busy={step.name === 'reading' ? '' : undefined}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
        >
          <IconFileSpreadsheet aria-hidden size={ICON_SIZE.mark} />
          <strong>
            {step.name === 'reading' ? IMPORT_TEXTS.reading : IMPORT_TEXTS.drop}
          </strong>
          <span className="dunari-drop-button">{IMPORT_TEXTS.pick}</span>
          <small>{IMPORT_TEXTS.hint}</small>
          <input
            type="file"
            accept={`.xlsx,${XLSX_TYPE}`}
            aria-label={IMPORT_TEXTS.pick}
            disabled={step.name === 'reading'}
            onChange={(event) => void read(event.currentTarget.files?.[0])}
          />
        </label>
        {step.name === 'pick' && <Problem text={step.problem ?? null} />}
        <div className="dunari-explained">
          <button
            type="button"
            className="dunari-link"
            onClick={downloadTemplate}
          >
            {IMPORT_TEXTS.template}
          </button>
          <Info about={IMPORT_TEXTS.title} text={IMPORT_TEXTS.lead} />
        </div>
      </div>
    </ModalSteps>
  );
}

export function ImportModal({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose(): void;
}) {
  const [turn, setTurn] = useState(0);
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      onExitTransitionEnd={() => setTurn((current) => current + 1)}
      title={IMPORT_TEXTS.title}
      size="lg"
      centered
    >
      <ImportFlow key={turn} onClose={onClose} />
    </Modal>
  );
}
