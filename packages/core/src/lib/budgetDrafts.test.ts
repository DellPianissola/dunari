import type { BudgetView, Draft } from '@dunari/contracts/ledger';
import { budget } from '../../testing/budgets';
import { budgetClearDrafts, budgetSetDrafts } from './budgetDrafts';
import { spansOverlap } from './spans';

let ids = 0;
const newId = () => `new-${(ids += 1)}`;
const at = (month: string, today = month) => ({
  categoryId: 'food',
  month,
  today,
  newId,
});
beforeEach(() => {
  ids = 0;
});

const { id: _id, deleted: _deleted, ...always } = budget();
const once = { fixedCents: 50000, percentBps: 0, endMonth: '2026-06' };
const put = (id: string, data: object) => ({ type: 'budget.put', id, data });

function served(budgets: BudgetView[], drafts: Draft[]): BudgetView[] {
  return drafts.reduce((rows, draft) => {
    const others = rows.filter((row) => row.id !== draft.id);
    if (draft.type !== 'budget.put') return others;
    const crossed = others.some(
      (row) =>
        row.categoryId === draft.data.categoryId &&
        spansOverlap(row, draft.data),
    );
    if (crossed) throw new Error(`refused ${draft.id}`);
    return [...others, { ...draft.data, id: draft.id, deleted: false }];
  }, budgets);
}

const spans = (rows: BudgetView[]) =>
  rows
    .map((row) => [row.startMonth, row.endMonth, row.fixedCents])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])));

describe('budgetSetDrafts', () => {
  it('keeps the duration of a new limit set in a month that has passed', () => {
    const always = { fixedCents: 50000, percentBps: 0, endMonth: null };
    expect(budgetSetDrafts([], always, at('2026-03', '2026-09'))).toEqual([
      put('new-1', { categoryId: 'food', ...always, startMonth: '2026-03' }),
    ]);
  });

  it('sends the changes in an order the server takes one by one', () => {
    const later = budget({
      id: 'later',
      fixedCents: 30000,
      startMonth: '2026-08',
      endMonth: '2026-10',
    });
    const last = budget({ id: 'last', startMonth: '2026-11' });
    const rows = [budget({ endMonth: '2026-06' }), later, last];
    const whole = { fixedCents: 50000, percentBps: 0, endMonth: null };

    expect(
      spans(served(rows, budgetSetDrafts(rows, whole, at('2026-05')))),
    ).toEqual([
      ['2026-03', '2026-04', 80000],
      ['2026-05', null, 50000],
    ]);
    expect(
      spans(
        served(
          rows,
          budgetSetDrafts(
            rows,
            { ...whole, endMonth: '2026-09' },
            at('2026-07'),
          ),
        ),
      ),
    ).toEqual([
      ['2026-03', '2026-06', 80000],
      ['2026-07', '2026-09', 50000],
      ['2026-10', '2026-10', 30000],
      ['2026-11', null, 80000],
    ]);
    expect(
      spans(
        served(rows, budgetSetDrafts(rows, whole, at('2026-09', '2026-12'))),
      ),
    ).toEqual([
      ['2026-03', '2026-06', 80000],
      ['2026-08', '2026-08', 30000],
      ['2026-09', '2026-09', 50000],
      ['2026-10', '2026-10', 30000],
      ['2026-11', null, 80000],
    ]);
    expect(
      spans(served(rows, budgetClearDrafts(rows, at('2026-09', '2026-12')))),
    ).toEqual([
      ['2026-03', '2026-06', 80000],
      ['2026-08', '2026-08', 30000],
      ['2026-10', '2026-10', 30000],
      ['2026-11', null, 80000],
    ]);
  });

  it('creates the limit of a category that had none', () => {
    expect(budgetSetDrafts([], once, at('2026-06'))).toEqual([
      put('new-1', { categoryId: 'food', ...once, startMonth: '2026-06' }),
    ]);
  });

  it('changes from this month on and keeps the months before', () => {
    const drafts = budgetSetDrafts(
      [budget()],
      { fixedCents: 50000, percentBps: 0, endMonth: null },
      at('2026-06'),
    );
    expect(drafts).toEqual([
      put('budget', { ...always, endMonth: '2026-05' }),
      put('new-1', {
        ...always,
        fixedCents: 50000,
        startMonth: '2026-06',
      }),
    ]);
  });

  it('ends the old limit when the new one lasts less', () => {
    expect(budgetSetDrafts([budget()], once, at('2026-06'))).toEqual([
      put('budget', { ...always, endMonth: '2026-05' }),
      put('new-1', { ...always, ...once, startMonth: '2026-06' }),
    ]);
  });

  it('rewrites the same row when the limit was born this month', () => {
    expect(budgetSetDrafts([budget()], once, at('2026-03'))).toEqual([
      put('budget', { ...always, ...once, endMonth: '2026-06' }),
    ]);
  });

  it('changes a past month alone and keeps the ones around it', () => {
    const drafts = budgetSetDrafts(
      [budget()],
      { fixedCents: 50000, percentBps: 0, endMonth: null },
      at('2026-06', '2026-09'),
    );
    expect(drafts).toEqual([
      put('budget', { ...always, endMonth: '2026-05' }),
      put('new-1', { ...always, startMonth: '2026-07' }),
      put('new-2', {
        ...always,
        fixedCents: 50000,
        startMonth: '2026-06',
        endMonth: '2026-06',
      }),
    ]);
  });

  it('takes over the later limits that the new one covers', () => {
    const later = budget({
      id: 'later',
      startMonth: '2026-08',
      endMonth: '2026-09',
    });
    const beyond = budget({ id: 'beyond', startMonth: '2026-10' });
    const drafts = budgetSetDrafts(
      [budget({ endMonth: '2026-06' }), later, beyond],
      { fixedCents: 50000, percentBps: 0, endMonth: '2026-11' },
      at('2026-07'),
    );
    expect(drafts).toEqual([
      put('beyond', { ...always, startMonth: '2026-12' }),
      put('later', {
        ...always,
        fixedCents: 50000,
        startMonth: '2026-07',
        endMonth: '2026-11',
      }),
    ]);
  });

  it('writes nothing when the limit stays as it is', () => {
    const same = { fixedCents: 80000, percentBps: 0, endMonth: null };
    expect(budgetSetDrafts([budget()], same, at('2026-06'))).toEqual([]);
  });

  it('counts a change in the share of the incomes as a new limit', () => {
    const shared = { fixedCents: 80000, percentBps: 500, endMonth: null };
    expect(budgetSetDrafts([budget()], shared, at('2026-06'))).toHaveLength(2);
  });

  it('leaves the other categories alone', () => {
    const other = budget({ id: 'other', categoryId: 'home' });
    expect(budgetSetDrafts([other], once, at('2026-06'))).toHaveLength(1);
  });
});

describe('budgetClearDrafts', () => {
  it('ends the limit in the month before', () => {
    expect(budgetClearDrafts([budget()], at('2026-06'))).toEqual([
      put('budget', { ...always, endMonth: '2026-05' }),
    ]);
  });

  it('deletes a limit taken away in the month it was born', () => {
    expect(budgetClearDrafts([budget()], at('2026-03'))).toEqual([
      { type: 'budget.delete', id: 'budget' },
    ]);
  });

  it('keeps a later limit of the same category', () => {
    const later = budget({ id: 'later', startMonth: '2026-08' });
    expect(
      budgetClearDrafts(
        [budget({ endMonth: '2026-06' }), later],
        at('2026-05'),
      ),
    ).toEqual([put('budget', { ...always, endMonth: '2026-04' })]);
  });

  it('takes a past month alone out', () => {
    expect(budgetClearDrafts([budget()], at('2026-06', '2026-09'))).toEqual([
      put('budget', { ...always, endMonth: '2026-05' }),
      put('new-1', { ...always, startMonth: '2026-07' }),
    ]);
  });

  it('writes nothing where there is no limit', () => {
    expect(budgetClearDrafts([budget()], at('2026-01'))).toEqual([]);
  });
});
