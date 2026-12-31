import { type ReactNode, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import type { GoalView, ObjectiveView } from '@dunari/contracts/ledger';
import type { ExpenseView, IncomeView } from '@dunari/core/api/spaces';
import { useSubscription } from '@dunari/core/api/useSubscription';
import type { BudgetRow } from '@dunari/core/lib/budgets';
import { inYear, monthOf, yearOf } from '@dunari/core/lib/month';
import { SCREENS, type ScreenKey } from '@dunari/core/lib/screens';
import { LedgerFilterProvider } from '@dunari/core/sync/ledgerFilter';
import { useAssistant } from '@dunari/core/sync/useAssistant';
import { AccountSheet } from '../components/AccountSheet';
import { AppHeader } from '../components/AppHeader';
import { BudgetSheet } from '../components/BudgetSheet';
import { BulkSheet } from '../components/BulkSheet';
import { DepositSheet } from '../components/DepositSheet';
import { EmailNag } from '../components/EmailNag';
import { ExpenseSheet } from '../components/ExpenseSheet';
import { GoalSheet } from '../components/GoalSheet';
import { GuideSheet } from '../components/GuideSheet';
import { ReflowContext } from '../components/Flow';
import { IncomeSheet } from '../components/IncomeSheet';
import { ObjectiveSheet } from '../components/ObjectiveSheet';
import { OpeningSheet } from '../components/OpeningSheet';
import { Under, useResize } from '../components/Resize';
import { ScreenDeck } from '../components/ScreenDeck';
import { SyncNotice } from '../components/SyncNotice';
import { TabBar } from '../components/TabBar';
import { useTheme } from '../theme/theme';
import { useEditing } from '../components/useEditing';
import { EntriesScreen } from './EntriesScreen';
import { GoalsScreen } from './GoalsScreen';
import { MonthScreen } from './MonthScreen';
import { YearScreen } from './YearScreen';

export function WorkspaceScreen() {
  const { colors } = useTheme();
  const { box, reflow, settle, resizing } = useResize();
  const [screen, setScreen] = useState<ScreenKey>('month');
  const [month, setMonth] = useState(() => monthOf(new Date()));
  const expense = useEditing<ExpenseView>();
  const income = useEditing<IncomeView>();
  const goal = useEditing<GoalView>();
  const budget = useEditing<BudgetRow>();
  const objective = useEditing<ObjectiveView>();
  const deposit = useEditing<ObjectiveView>();
  const opening = useEditing<never>();
  const bulk = useEditing<never>();
  const [accountOpen, setAccountOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const assistant = useAssistant();
  const { subscription } = useSubscription();

  const select = (next: ScreenKey) => {
    Keyboard.dismiss();
    setScreen(next);
  };

  const views: Record<ScreenKey, ReactNode> = {
    month: (
      <MonthScreen
        month={month}
        onMonth={setMonth}
        onEditIncome={income.edit}
        onEditExpense={expense.edit}
        onOpening={() => opening.edit(null)}
        onAddBudget={() => budget.edit(null)}
        onEditBudget={budget.edit}
      />
    ),
    entries: (
      <EntriesScreen
        month={month}
        onMonth={setMonth}
        onAddEntry={() => bulk.edit(null)}
        onEditExpense={expense.edit}
        onEditIncome={income.edit}
        onAddBudget={() => budget.edit(null)}
        onEditBudget={budget.edit}
      />
    ),
    year: (
      <YearScreen
        year={yearOf(month)}
        onYear={(year) => setMonth((current) => inYear(current, year))}
      />
    ),
    goals: (
      <GoalsScreen
        month={month}
        onMonth={setMonth}
        onAddGoal={() => goal.edit(null)}
        onEditGoal={goal.edit}
        onAddObjective={() => objective.edit(null)}
        onEditObjective={objective.edit}
        onDeposit={deposit.edit}
      />
    ),
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppHeader
        onAccount={() => setAccountOpen(true)}
        onGuide={assistant.status ? () => setGuideOpen(true) : undefined}
        eye={screen !== 'month'}
      />
      <View ref={box} collapsable={false} onLayout={settle}>
        <ReflowContext value={reflow}>
          <SyncNotice />
          <EmailNag />
        </ReflowContext>
      </View>
      <Under resizing={resizing} stretch style={styles.screen}>
        <LedgerFilterProvider>
          <ScreenDeck
            active={screen}
            pages={SCREENS.map(({ key }) => ({ key, node: views[key] }))}
          />
        </LedgerFilterProvider>
      </Under>
      <TabBar active={screen} onSelect={select} />
      <ExpenseSheet
        visible={expense.open}
        expense={expense.target}
        month={month}
        onClose={expense.close}
      />
      <IncomeSheet
        visible={income.open}
        income={income.target}
        onClose={income.close}
      />
      <GoalSheet
        visible={goal.open}
        goal={goal.target}
        month={month}
        onClose={goal.close}
      />
      <BudgetSheet
        visible={budget.open}
        row={budget.target}
        month={month}
        onClose={budget.close}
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
      <GuideSheet
        visible={guideOpen}
        assistant={assistant}
        subscription={subscription}
        onClose={() => setGuideOpen(false)}
      />
      <AccountSheet
        visible={accountOpen}
        subscription={subscription}
        onClose={() => setAccountOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
