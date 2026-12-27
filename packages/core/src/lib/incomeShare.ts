import type { SpaceData } from '../sync/spaceStore';
import { GOAL_LIMITS } from './limits';
import type { YearMonth } from './month';
import { sharePeakBps, type ShareRoom } from './spans';

interface Skip {
  goalId?: string;
  categoryId?: string;
}

export function shareRoom(
  ledger: Pick<SpaceData, 'goals' | 'budgets'>,
  month: YearMonth,
  { goalId, categoryId }: Skip,
  past: boolean,
): ShareRoom {
  const others = [
    ...ledger.goals.filter((goal) => !goal.deleted && goal.id !== goalId),
    ...ledger.budgets.filter(
      (budget) => !budget.deleted && budget.categoryId !== categoryId,
    ),
  ];
  return (endMonth) =>
    GOAL_LIMITS.maxPercentBps -
    sharePeakBps(
      { startMonth: month, endMonth: past ? month : endMonth },
      others,
    );
}
