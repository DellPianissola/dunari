import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, LayoutAnimation } from 'react-native';
import { LedgerFilterProvider } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { renderScreen } from '../../testing/render';
import { field } from '../../testing/select';
import {
  expenseView,
  incomeView,
  SOLO_SPACE,
  spaceValue,
} from '../../testing/space';
import { ExpenseList } from './ExpenseList';
import { FilterBar } from './FilterBar';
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
      <FilterBar sortable />
      <ExpenseList month={THIS_MONTH} onEdit={jest.fn()} />
      <IncomeList month={THIS_MONTH} onAdd={jest.fn()} onEdit={jest.fn()} />
    </LedgerFilterProvider>,
  );
};

const search = () => screen.getByLabelText('Buscar por nome');
const openFilters = () => fireEvent.press(screen.getByLabelText(/^Filtros/));
const GROUPS: Record<string, string> = {
  Mercado: 'Categoria',
  Moradia: 'Categoria',
  'Todo mês': 'Pagamento',
  Bia: 'Pessoa',
};
const back = () =>
  act(async () => {
    screen.container
      .queryAll(
        (node) => node.props.visible && 'onRequestClose' in node.props,
      )[0]
      .props.onRequestClose();
  });
const pick = async (name: string) => {
  await fireEvent.press(field(GROUPS[name]));
  await fireEvent.press(screen.getByRole('checkbox', { name }));
  expect(screen.getByRole('checkbox', { name })).toBeChecked();
  await back();
};

describe('FilterBar', () => {
  it('filters expenses and incomes by name, ignoring accents', async () => {
    await show();
    await fireEvent.changeText(search(), 'salario');

    expect(screen.queryByText('Aluguel')).toBeNull();
    expect(screen.getByText('Salário')).toBeOnTheScreen();
    expect(
      screen.getByText('Nenhum gasto com estes filtros.'),
    ).toBeOnTheScreen();
  });

  it('splits what repeats and orders the expenses', async () => {
    const small = expenseView({ id: 'e3', name: 'Academia', totalCents: 100 });
    await show({ expenses: [rent, market, small] });
    expect(screen.getByRole('header', { name: 'Todo mês' })).toBeOnTheScreen();
    expect(
      screen.getByRole('header', { name: 'Só deste mês' }),
    ).toBeOnTheScreen();
    const names = () =>
      screen
        .getAllByText(/^(Aluguel|Academia)$/)
        .map((node) => node.children[0]);
    expect(names()).toEqual(['Academia', 'Aluguel']);

    await openFilters();
    await fireEvent.press(field('Ordenar por'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Maior valor' }));
    expect(names()).toEqual(['Aluguel', 'Academia']);
  });

  it('clears the search from the field', async () => {
    await show();
    expect(screen.queryByLabelText('Limpar busca')).toBeNull();

    await fireEvent.changeText(search(), 'feira');
    await fireEvent.press(screen.getByLabelText('Limpar busca'));

    expect(search().props.value).toBe('');
    expect(screen.getByText('Aluguel')).toBeOnTheScreen();
  });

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
    await fireEvent.changeText(search(), 'feira');
    await openFilters();
    expect(
      screen.getByRole('button', { name: 'Limpar filtros' }),
    ).toBeEnabled();
    await pick('Moradia');
    await fireEvent.press(
      screen.getByRole('button', { name: 'Limpar filtros' }),
    );

    expect(search().props.value).toBe('');
    expect(screen.getByText('Aluguel')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Limpar filtros' }),
    ).toBeDisabled();
  });

  describe('motion', () => {
    const reduceMotion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled');
    const animate = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);

    const settled = () =>
      waitFor(() => expect(reduceMotion).toHaveBeenCalled());

    beforeEach(() => {
      animate.mockClear();
      reduceMotion.mockClear().mockResolvedValue(false);
    });

    it('settles the lists when a choice changes, not while typing', async () => {
      await show();
      await settled();
      await fireEvent.changeText(search(), 'fei');
      expect(animate).not.toHaveBeenCalled();

      await openFilters();
      await pick('Mercado');
      expect(animate).toHaveBeenCalledTimes(1);
    });

    it('stays still when the system asks for less motion', async () => {
      reduceMotion.mockResolvedValue(true);
      await show();
      await settled();
      await openFilters();
      await pick('Mercado');

      expect(animate).not.toHaveBeenCalled();
    });
  });

  it('does not offer people in a space of one', async () => {
    await show({ space: SOLO_SPACE });
    await openFilters();

    expect(field('Categoria')).toBeOnTheScreen();
    expect(screen.queryByRole('combobox', { name: /^Pessoa/ })).toBeNull();
  });
});
