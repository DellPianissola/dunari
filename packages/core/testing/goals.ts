import type { ContributionView, GoalView } from '@dunari/contracts/ledger';

export const goal = (over: Partial<GoalView> = {}): GoalView => ({
  id: 'goal',
  name: 'Reserva',
  fixedCents: 50000,
  percentBps: 0,
  startMonth: '2026-03',
  endMonth: null,
  deleted: false,
  ...over,
});

export const contribution = (
  over: Partial<ContributionView> = {},
): ContributionView => ({
  id: 'c1',
  goalId: 'goal',
  month: '2026-03',
  amountCents: 20000,
  deleted: false,
  ...over,
});
