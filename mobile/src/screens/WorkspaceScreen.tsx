import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ExpenseView, IncomeView } from '@dunari/core/api/spaces';
import { addMonths, monthOf, yearOf } from '@dunari/core/lib/month';
import { SCREENS, type ScreenKey } from '@dunari/core/lib/screens';
import { LedgerFilterProvider } from '@dunari/core/sync/ledgerFilter';
import { AccountSheet } from '../components/AccountSheet';
import { AppHeader } from '../components/AppHeader';
import { ExpenseSheet } from '../components/ExpenseSheet';
import { IncomeSheet } from '../components/IncomeSheet';
import { SyncNotice } from '../components/SyncNotice';
import { TabBar } from '../components/TabBar';
import { useTheme } from '../theme/theme';
import { EntriesScreen } from './EntriesScreen';
import { MonthScreen } from './MonthScreen';
import { YearScreen } from './YearScreen';

interface Editing<T> {
  open: boolean;
  target: T | null;
}

const CLOSED = { open: false, target: null };
const MONTHS_IN_YEAR = 12;

export function WorkspaceScreen() {
  const { colors } = useTheme();
  const [screen, setScreen] = useState<ScreenKey>('month');
  const [month, setMonth] = useState(() => monthOf(new Date()));
  const [expense, setExpense] = useState<Editing<ExpenseView>>(CLOSED);
  const [income, setIncome] = useState<Editing<IncomeView>>(CLOSED);
  const [accountOpen, setAccountOpen] = useState(false);

  const title = SCREENS.find((item) => item.key === screen)?.label ?? '';
  const editExpense = (target: ExpenseView | null) =>
    setExpense({ open: true, target });
  const editIncome = (target: IncomeView | null) =>
    setIncome({ open: true, target });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppHeader onAccount={() => setAccountOpen(true)} />
      <SyncNotice />
      <LedgerFilterProvider>
        <View style={styles.body}>
          {screen === 'month' ? (
            <MonthScreen
              title={title}
              month={month}
              onMonth={setMonth}
              onAddIncome={() => editIncome(null)}
              onEditIncome={editIncome}
              onEditExpense={editExpense}
            />
          ) : null}
          {screen === 'entries' ? (
            <EntriesScreen
              title={title}
              month={month}
              onMonth={setMonth}
              onAddExpense={() => editExpense(null)}
              onEditExpense={editExpense}
              onAddIncome={() => editIncome(null)}
              onEditIncome={editIncome}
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
        </View>
      </LedgerFilterProvider>
      <TabBar active={screen} onSelect={setScreen} />
      <ExpenseSheet
        visible={expense.open}
        expense={expense.target}
        month={month}
        onClose={() => setExpense((current) => ({ ...current, open: false }))}
      />
      <IncomeSheet
        visible={income.open}
        income={income.target}
        month={month}
        onClose={() => setIncome((current) => ({ ...current, open: false }))}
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
