import { budget } from '../../testing/budgets';
import { goal } from '../../testing/goals';
import { shareRoom } from './incomeShare';

const ledger = {
  goals: [
    goal({ id: 'trip', percentBps: 2000, startMonth: '2026-01' }),
    goal({ id: 'gone', percentBps: 9000, deleted: true }),
  ],
  budgets: [
    budget({ categoryId: 'food', percentBps: 3000, startMonth: '2026-06' }),
    budget({ id: 'home', categoryId: 'home', percentBps: 1000 }),
  ],
};

describe('shareRoom', () => {
  it('leaves what goals and limits of the months have not taken', () => {
    const room = shareRoom(ledger, '2026-04', {}, false);
    expect(room('2026-05')).toBe(7000);
    expect(room(null)).toBe(4000);
  });

  it('skips the goal or the category being changed', () => {
    expect(shareRoom(ledger, '2026-06', { goalId: 'trip' }, false)(null)).toBe(
      6000,
    );
    expect(
      shareRoom(ledger, '2026-06', { categoryId: 'food' }, false)(null),
    ).toBe(7000);
  });

  it('looks at a past month alone', () => {
    expect(shareRoom(ledger, '2026-04', {}, true)(null)).toBe(7000);
  });
});
