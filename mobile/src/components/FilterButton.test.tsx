import { fireEvent, screen } from '@testing-library/react-native';
import { LedgerFilterProvider } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { openFilters, pickFilter } from '../../testing/filters';
import { renderScreen } from '../../testing/render';
import { field } from '../../testing/select';
import {
  expenseView,
  incomeView,
  METHODS,
  SOLO_SPACE,
  spaceValue,
} from '../../testing/space';
import { ExpenseList } from './ExpenseList';
import { FilterButton } from './FilterButton';
import { IncomeList } from './IncomeList';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

freezeToday();

const rent = expenseView({ day: null });
const market = expenseView({
  id: 'expense-2',
  name: 'Feira',
  categoryId: 'market',
  kind: 'ONE_OFF',
  totalCents: 30000,
  spentById: 'bia',
  day: null,
});

const show = async (patch: Parameters<typeof spaceValue>[0] = {}) => {
  jest.mocked(useSpace).mockReturnValue(
    spaceValue({
      expenses: [rent, market],
      incomes: [incomeView()],
      ...patch,
    }),
  );
  await renderScreen(
    <LedgerFilterProvider>
      <FilterButton />
      <ExpenseList month={THIS_MONTH} onEdit={jest.fn()} />
      <IncomeList month={THIS_MONTH} onAdd={jest.fn()} onEdit={jest.fn()} />
    </LedgerFilterProvider>,
  );
};

const GROUPS: Record<string, string> = {
  Mercado: 'Categoria',
  Moradia: 'Categoria',
  'Todo mês': 'Pagamento',
  Bia: 'Pessoa',
};
const pick = (name: string) => pickFilter(GROUPS[name], name);

describe('FilterButton', () => {
  it('says each group takes everything until something is picked', async () => {
    await show();
    await openFilters();
    expect(field('Pagamento')).toHaveAccessibleName('Pagamento: Todos');
    expect(field('Categoria')).toHaveAccessibleName('Categoria: Todas');
    expect(field('Pessoa')).toHaveAccessibleName('Pessoa: Todas');
  });

  it('filters by category and counts what is picked', async () => {
    await show();
    await openFilters();
    await pick('Mercado');

    expect(screen.queryByText('Aluguel')).toBeNull();
    expect(screen.getByText('Feira')).toBeOnTheScreen();
    expect(screen.getByText('Salário')).toBeOnTheScreen();
    expect(screen.getByLabelText('Filtros, 1 ativo')).toBeOnTheScreen();
  });

  it('adds up choices of the same group and narrows across groups', async () => {
    await show();
    await openFilters();
    await pick('Mercado');
    await pick('Moradia');
    expect(screen.getByText('Aluguel')).toBeOnTheScreen();
    expect(screen.getByText('Feira')).toBeOnTheScreen();

    await pick('Todo mês');
    expect(screen.queryByText('Feira')).toBeNull();
    expect(screen.getByLabelText('Filtros, 3 ativos')).toBeOnTheScreen();
  });

  it('offers no payment method filter in a space without any', async () => {
    await show();
    await openFilters();
    expect(screen.queryByRole('combobox', { name: /^Pago com/ })).toBeNull();
  });

  it('filters by what it was paid with', async () => {
    await show({
      paymentMethods: METHODS,
      expenses: [rent, { ...market, paidWithId: 'pix' }],
    });
    await openFilters();
    await pickFilter('Pago com', 'Pix');

    expect(screen.queryByText('Aluguel')).toBeNull();
    expect(screen.getByText('Feira')).toBeOnTheScreen();
  });

  it('filters incomes too when a person is picked', async () => {
    await show();
    await openFilters();
    await pick('Bia');

    expect(screen.queryByText('Aluguel')).toBeNull();
    expect(screen.getByText('Feira')).toBeOnTheScreen();
    expect(
      screen.getByText('Nenhuma entrada com estes filtros.'),
    ).toBeOnTheScreen();
  });

  it('clears everything at once', async () => {
    await show();
    await openFilters();
    await pick('Moradia');
    expect(
      screen.getByRole('button', { name: 'Limpar filtros' }),
    ).toBeEnabled();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Limpar filtros' }),
    );

    expect(screen.getByText('Aluguel')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Limpar filtros' }),
    ).toBeDisabled();
  });

  it('does not offer people in a space of one', async () => {
    await show({ space: SOLO_SPACE });
    await openFilters();

    expect(field('Categoria')).toBeOnTheScreen();
    expect(screen.queryByRole('combobox', { name: /^Pessoa/ })).toBeNull();
  });
});
