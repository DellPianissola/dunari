import type { ContributionView } from '@dunari/contracts/ledger';
import { contribution, goal } from '../../testing/goals';
import { goalDoneDrafts, goalEndDrafts, goalSaveDrafts } from './goalDrafts';

let ids = 0;
const newId = () => `new-${(ids += 1)}`;
const editIn = (
  month: string,
  contributions: ContributionView[] = [],
  today = month,
) => ({ month, today, contributions, newId });
beforeEach(() => {
  ids = 0;
});

describe('goalSaveDrafts', () => {
  const { id: _id, deleted: _deleted, ...kept } = goal();
  const changed = { ...kept, fixedCents: 80000 };

  it('creates a goal under a new id', () => {
    expect(goalSaveDrafts(null, changed, editIn('2026-03'))).toEqual([
      { type: 'goal.put', id: 'new-1', data: changed },
    ]);
  });

  it('starts a new value from this month on and keeps the past', () => {
    expect(goalSaveDrafts(goal(), changed, editIn('2026-06'))).toEqual([
      { type: 'goal.put', id: 'goal', data: { ...kept, endMonth: '2026-05' } },
      {
        type: 'goal.put',
        id: 'new-1',
        data: { ...changed, startMonth: '2026-06' },
      },
    ]);
  });

  it('carries what was set aside from this month on to the new value', () => {
    const drafts = goalSaveDrafts(
      goal(),
      changed,
      editIn('2026-06', [
        contribution({ id: 'past', month: '2026-05' }),
        contribution({ id: 'now', month: '2026-06', amountCents: 30000 }),
        contribution({ id: 'later', month: '2026-07' }),
        contribution({ id: 'gone', month: '2026-06', deleted: true }),
        contribution({ id: 'other', month: '2026-06', goalId: 'x' }),
      ]),
    );
    expect(drafts.slice(2)).toEqual([
      {
        type: 'contribution.put',
        id: 'now',
        data: { goalId: 'new-1', month: '2026-06', amountCents: 30000 },
      },
      {
        type: 'contribution.put',
        id: 'later',
        data: { goalId: 'new-1', month: '2026-07', amountCents: 20000 },
      },
    ]);
  });

  it('rewrites in place in the month the goal started', () => {
    expect(goalSaveDrafts(goal(), changed, editIn('2026-03'))).toEqual([
      { type: 'goal.put', id: 'goal', data: changed },
    ]);
  });

  it('rewrites in place when only the name changes', () => {
    const renamed = { ...kept, name: 'Colchão' };
    expect(goalSaveDrafts(goal(), renamed, editIn('2026-06'))).toEqual([
      { type: 'goal.put', id: 'goal', data: renamed },
    ]);
  });

  it('does not reopen a goal that already ended', () => {
    const ended = goal({ endMonth: '2026-05' });
    const fields = { ...changed, endMonth: '2026-05' };
    expect(goalSaveDrafts(ended, fields, editIn('2026-08'))).toEqual([
      { type: 'goal.put', id: 'goal', data: fields },
    ]);
  });
});

describe('changing a goal without touching the other months', () => {
  const { id: _id, deleted: _deleted, ...kept } = goal();
  const saved = [
    contribution({ id: 'april', month: '2026-04' }),
    contribution({ id: 'june', month: '2026-06' }),
    contribution({ id: 'july', month: '2026-07' }),
  ];

  it('stops repeating in place and drops what was set aside beyond it', () => {
    const once = { ...kept, endMonth: '2026-06' };
    expect(goalSaveDrafts(goal(), once, editIn('2026-06', saved))).toEqual([
      { type: 'contribution.delete', id: 'july' },
      { type: 'goal.put', id: 'goal', data: once },
    ]);
  });

  it('changes a month that has passed and no other', () => {
    const changed = { ...kept, fixedCents: 80000 };
    expect(
      goalSaveDrafts(goal(), changed, editIn('2026-06', saved, '2026-12')),
    ).toEqual([
      { type: 'goal.put', id: 'goal', data: { ...kept, endMonth: '2026-05' } },
      {
        type: 'goal.put',
        id: 'new-2',
        data: { ...changed, startMonth: '2026-06', endMonth: '2026-06' },
      },
      {
        type: 'contribution.put',
        id: 'june',
        data: { goalId: 'new-2', month: '2026-06', amountCents: 20000 },
      },
      {
        type: 'goal.put',
        id: 'new-1',
        data: { ...kept, startMonth: '2026-07' },
      },
      {
        type: 'contribution.put',
        id: 'july',
        data: { goalId: 'new-1', month: '2026-07', amountCents: 20000 },
      },
    ]);
  });

  it('changes the first month, already passed, and no other', () => {
    const changed = { ...kept, fixedCents: 80000 };
    expect(
      goalSaveDrafts(goal(), changed, editIn('2026-03', [], '2026-12')),
    ).toEqual([
      {
        type: 'goal.put',
        id: 'goal',
        data: { ...changed, endMonth: '2026-03' },
      },
      {
        type: 'goal.put',
        id: 'new-1',
        data: { ...kept, startMonth: '2026-04' },
      },
    ]);
  });

  it('leaves out one month that has passed and keeps the rest', () => {
    expect(goalEndDrafts(goal(), editIn('2026-06', saved, '2026-12'))).toEqual([
      { type: 'contribution.delete', id: 'june' },
      { type: 'goal.put', id: 'goal', data: { ...kept, endMonth: '2026-05' } },
      {
        type: 'goal.put',
        id: 'new-1',
        data: { ...kept, startMonth: '2026-07' },
      },
      {
        type: 'contribution.put',
        id: 'july',
        data: { goalId: 'new-1', month: '2026-07', amountCents: 20000 },
      },
    ]);
  });

  it('starts a month later when the first one is left out', () => {
    expect(goalEndDrafts(goal(), editIn('2026-03', saved, '2026-12'))).toEqual([
      {
        type: 'goal.put',
        id: 'goal',
        data: { ...kept, startMonth: '2026-04' },
      },
    ]);
  });
});

describe('goalEndDrafts', () => {
  it('closes the goal on the month before when it has a past', () => {
    expect(goalEndDrafts(goal(), editIn('2026-06'))).toEqual([
      {
        type: 'goal.put',
        id: 'goal',
        data: expect.objectContaining({ endMonth: '2026-05' }),
      },
    ]);
  });

  it('takes back what was set aside from the closing month on', () => {
    const drafts = goalEndDrafts(
      goal(),
      editIn('2026-06', [
        contribution({ id: 'past', month: '2026-05' }),
        contribution({ id: 'now', month: '2026-06' }),
        contribution({ id: 'later', month: '2026-07' }),
      ]),
    );
    expect(drafts.slice(0, -1)).toEqual([
      { type: 'contribution.delete', id: 'now' },
      { type: 'contribution.delete', id: 'later' },
    ]);
  });

  it('removes a goal that started this month, with what was put in it', () => {
    expect(
      goalEndDrafts(
        goal(),
        editIn('2026-03', [
          contribution(),
          contribution({ id: 'other', goalId: 'x' }),
          contribution({ id: 'gone', deleted: true }),
        ]),
      ),
    ).toEqual([
      { type: 'contribution.delete', id: 'c1' },
      { type: 'goal.delete', id: 'goal' },
    ]);
  });

  it('removes a goal ended before it started', () => {
    expect(goalEndDrafts(goal(), editIn('2026-01', [contribution()]))).toEqual([
      { type: 'contribution.delete', id: 'c1' },
      { type: 'goal.delete', id: 'goal' },
    ]);
  });
});

describe('goalDoneDrafts', () => {
  it('creates the amount of the month', () => {
    expect(goalDoneDrafts('goal', [], '2026-03', 30000, newId)).toEqual([
      {
        type: 'contribution.put',
        id: 'new-1',
        data: { goalId: 'goal', month: '2026-03', amountCents: 30000 },
      },
    ]);
  });

  it('rewrites the one it has and folds the extras into it', () => {
    expect(
      goalDoneDrafts(
        'goal',
        [
          contribution(),
          contribution({ id: 'c2' }),
          contribution({ id: 'april', month: '2026-04' }),
          contribution({ id: 'other', goalId: 'x' }),
        ],
        '2026-03',
        45000,
        newId,
      ),
    ).toEqual([
      { type: 'contribution.delete', id: 'c2' },
      {
        type: 'contribution.put',
        id: 'c1',
        data: { goalId: 'goal', month: '2026-03', amountCents: 45000 },
      },
    ]);
  });

  it('removes everything when the amount goes to zero', () => {
    expect(
      goalDoneDrafts('goal', [contribution()], '2026-03', 0, newId),
    ).toEqual([{ type: 'contribution.delete', id: 'c1' }]);
  });
});
