import type {
  ContributionView,
  GoalFields,
  GoalView,
} from '@dunari/contracts/ledger';
import { withPending } from '../sync/spaceStore';
import { importedGoalDrafts } from './goalImport';

const fields = (over: Partial<GoalFields> = {}): GoalFields => ({
  name: 'Reserva',
  fixedCents: 10000,
  percentBps: 0,
  startMonth: '2026-01',
  endMonth: null,
  ...over,
});
const OLD: GoalView = { ...fields(), id: 'old', deleted: false };
const saved = (month: string, amountCents = 100): ContributionView => ({
  id: `c-${month}`,
  goalId: 'old',
  month,
  amountCents,
  deleted: false,
});

function outcome(
  planned: { fields: GoalFields; done?: [string, number][] }[],
  contributions: ContributionView[],
  goals = [OLD],
) {
  let next = 0;
  const newId = () => `new-${(next += 1)}`;
  const drafts = importedGoalDrafts(
    planned.map((goal) => ({
      id: newId(),
      fields: goal.fields,
      done: (goal.done ?? []).map(([month, amountCents]) => ({
        month,
        amountCents,
      })),
    })),
    goals,
    contributions,
    newId,
  );
  const after = withPending(
    {
      categories: [],
      expenses: [],
      incomes: [],
      goals,
      contributions,
      paymentMethods: [],
      budgets: [],
      objectives: [],
      deposits: [],
      openingBalances: [],
    },
    drafts.map((draft) => ({ ...draft, opId: 'op' })),
  );
  return after.goals
    .map((goal) => ({
      cents: goal.fixedCents,
      from: goal.startMonth,
      to: goal.endMonth,
      saved: after.contributions
        .filter(({ goalId }) => goalId === goal.id)
        .map(({ month, amountCents }) => `${month}:${amountCents}`)
        .sort(),
    }))
    .sort((a, b) => a.from.localeCompare(b.from));
}

describe('importedGoalDrafts', () => {
  it('moves what was set aside to the imported goal that starts with the old one', () => {
    expect(
      outcome(
        [{ fields: fields({ fixedCents: 20000 }), done: [['2026-01', 20000]] }],
        [saved('2026-01'), saved('2026-06')],
      ),
    ).toEqual([
      {
        cents: 20000,
        from: '2026-01',
        to: null,
        saved: ['2026-01:20000', '2026-06:100'],
      },
    ]);
  });

  it('keeps the old goal before and after a goal the sheet already ended', () => {
    expect(
      outcome(
        [
          {
            fields: fields({
              fixedCents: 20000,
              startMonth: '2026-03',
              endMonth: '2026-04',
            }),
          },
        ],
        [saved('2026-02'), saved('2026-03'), saved('2026-07')],
      ),
    ).toEqual([
      { cents: 10000, from: '2026-01', to: '2026-02', saved: ['2026-02:100'] },
      { cents: 20000, from: '2026-03', to: '2026-04', saved: ['2026-03:100'] },
      { cents: 10000, from: '2026-05', to: null, saved: ['2026-07:100'] },
    ]);
  });

  it('fits the values that follow each other in the sheet', () => {
    expect(
      outcome(
        [
          { fields: fields({ fixedCents: 20000, endMonth: '2026-02' }) },
          { fields: fields({ fixedCents: 30000, startMonth: '2026-03' }) },
        ],
        [saved('2026-02'), saved('2026-05')],
      ),
    ).toEqual([
      { cents: 20000, from: '2026-01', to: '2026-02', saved: ['2026-02:100'] },
      { cents: 30000, from: '2026-03', to: null, saved: ['2026-05:100'] },
    ]);
  });

  it('leaves goals of another name alone', () => {
    const other = { ...OLD, name: 'Viagem' };
    expect(
      outcome(
        [{ fields: fields({ fixedCents: 20000 }) }],
        [saved('2026-06')],
        [other],
      ),
    ).toContainEqual({
      cents: 10000,
      from: '2026-01',
      to: null,
      saved: ['2026-06:100'],
    });
  });
});
