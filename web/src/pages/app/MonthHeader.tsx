import { Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import { addMonths, monthLabel, type YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { StepNav } from '../../components/MonthNav';
import { PageHeader } from '../../components/PageHeader';
import { LedgerFilters } from './LedgerFilters';
import { ICON_SIZE } from '../../theme';

export interface PeriodProps {
  month: YearMonth;
  onMonth(month: YearMonth): void;
}

interface Props extends PeriodProps {
  title: string;
  guided?: boolean;
  onNewExpense(): void;
}

const TOUR = { nav: 'period', action: 'expense' } as const;

export function MonthHeader({
  title,
  month,
  onMonth,
  guided = false,
  onNewExpense,
}: Props) {
  return (
    <PageHeader
      title={title}
      tour={guided ? TOUR : undefined}
      nav={
        <StepNav
          label={monthLabel(month)}
          previous={SCREEN_TEXTS.previousMonth}
          next={SCREEN_TEXTS.nextMonth}
          onStep={(direction) => onMonth(addMonths(month, direction))}
        />
      }
      tools={<LedgerFilters />}
      action={
        <Button
          leftSection={<IconPlus aria-hidden size={ICON_SIZE.md} />}
          size="md"
          onClick={onNewExpense}
        >
          {ENTRY_TEXTS.newExpense}
        </Button>
      }
    />
  );
}
