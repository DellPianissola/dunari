import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { GoalView, ObjectiveView } from '@dunari/contracts/ledger';
import type { ExpenseView, IncomeView } from '@dunari/core/api/spaces';
import { addMonths, monthOf, yearOf } from '@dunari/core/lib/month';
import { SCREENS, type ScreenKey } from '@dunari/core/lib/screens';
import { LedgerFilterProvider } from '@dunari/core/sync/ledgerFilter';
import { AccountSheet } from '../components/AccountSheet';
import { AppHeader } from '../components/AppHeader';
import { BulkSheet } from '../components/BulkSheet';
import { DepositSheet } from '../components/DepositSheet';
import { EmailNag } from '../components/EmailNag';
import { ExpenseSheet } from '../components/ExpenseSheet';
import { GoalSheet } from '../components/GoalSheet';
import { IncomeSheet } from '../components/IncomeSheet';
import { ObjectiveSheet } from '../components/ObjectiveSheet';
import { OpeningSheet } from '../components/OpeningSheet';
import { SyncNotice } from '../components/SyncNotice';
import { TabBar } from '../components/TabBar';
import { Turn } from '../components/Turn';
import { useTheme } from '../theme/theme';
import { useEditing } from '../components/useEditing';
import { EntriesScreen } from './EntriesScreen';
import { GoalsScreen } from './GoalsScreen';
import { MonthScreen } from './MonthScreen';
import { YearScreen } from './YearScreen';

const MONTHS_IN_YEAR = 12;

export function WorkspaceScreen() {
  const { colors } = useTheme();
  const [screen, setScreen] = useState<ScreenKey>('month');
  const [month, setMonth] = useState(() => monthOf(new Date()));
  const expense = useEditing<ExpenseView>();
  const income = useEditing<IncomeView>();
  const goal = useEditing<GoalView>();
  const objective = useEditing<ObjectiveView>();
  const deposit = useEditing<ObjectiveView>();
  const opening = useEditing<never>();
  const bulk = useEditing<never>();
  const [accountOpen, setAccountOpen] = useState(false);

  const title = SCREENS.find((item) => item.key === screen)?.label ?? '';

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppHeader onAccount={() => setAccountOpen(true)} />
      <SyncNotice />
      <EmailNag />
      <LedgerFilterProvider>
        <Turn
          order={String(SCREENS.findIndex((item) => item.key === screen))}
          style={styles.body}
        >
          {screen === 'month' ? (
            <MonthScreen
              title={title}
              month={month}
              onMonth={setMonth}
              onAddIncome={() => income.edit(null)}
              onEditIncome={income.edit}
              onEditExpense={expense.edit}
              onOpening={() => opening.edit(null)}
            />
          ) : null}
          {screen === 'entries' ? (
            <EntriesScreen
              title={title}
              month={month}
              onMonth={setMonth}
              onAddExpense={() => bulk.edit(null)}
              onEditExpense={expense.edit}
              onAddIncome={() => income.edit(null)}
              onEditIncome={income.edit}
            />
          ) : null}
          {screen === 'year' ? (
            <YearScreen
              title={title}
              year={yearOf(month)}
              onYear={(year) =>
                setMonth(
                  addMonths(month, (year - yearOf(month)) * MONTHS_IN_YEAR),
                )
              }
            />
          ) : null}
          {screen === 'goals' ? (
            <GoalsScreen
              title={title}
              month={month}
              onMonth={setMonth}
              onAddGoal={() => goal.edit(null)}
              onEditGoal={goal.edit}
              onAddObjective={() => objective.edit(null)}
              onEditObjective={objective.edit}
              onDeposit={deposit.edit}
            />
          ) : null}
        </Turn>
      </LedgerFilterProvider>
      <TabBar active={screen} onSelect={setScreen} />
      <ExpenseSheet
        visible={expense.open}
        expense={expense.target}
        month={month}
        onClose={expense.close}
      />
      <IncomeSheet
        visible={income.open}
        income={income.target}
        month={month}
        onClose={income.close}
      />
      <GoalSheet
        visible={goal.open}
        goal={goal.target}
        month={month}
        onClose={goal.close}
      />
      <BulkSheet visible={bulk.open} month={month} onClose={bulk.close} />
      <ObjectiveSheet
        visible={objective.open}
        objective={objective.target}
        onClose={objective.close}
      />
      <DepositSheet
        visible={deposit.open}
        objective={deposit.target}
        month={month}
        onClose={deposit.close}
      />
      <OpeningSheet
        visible={opening.open}
        month={month}
        onClose={opening.close}
      />
      <AccountSheet
        visible={accountOpen}
        onClose={() => setAccountOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
});
