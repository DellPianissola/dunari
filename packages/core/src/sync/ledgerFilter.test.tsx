/** @jest-environment jsdom */
import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import type { ExpenseView, IncomeView } from '@dunari/contracts/ledger';
import * as filters from '../lib/filters';
import { NO_FILTER } from '../lib/filters';
import {
  LedgerFilterProvider,
  useFilteredSpace,
  useLedgerFilter,
} from './ledgerFilter';
import { type SpaceValue, useSpace } from './SpaceContext';

jest.mock('./SpaceContext', () => ({ useSpace: jest.fn() }));

const expense = (id: string, name: string, categoryId: string) =>
  ({ id, name, categoryId, kind: 'ONE_OFF', spentById: null }) as ExpenseView;

const SPACE = {
  space: { id: 's', name: 'Casa', role: 'OWNER', members: [] },
  categories: [{ id: 'home', name: 'Moradia', deleted: false }],
  expenses: [expense('a', 'Aluguel', 'home'), expense('b', 'Feira', 'gone')],
  incomes: [{ id: 'i', name: 'Salário', memberId: null } as IncomeView],
} as unknown as SpaceValue;

const wrapper = ({ children }: { children: ReactNode }) => (
  <LedgerFilterProvider>{children}</LedgerFilterProvider>
);

const mount = (inside = true) =>
  renderHook(() => ({ ...useLedgerFilter(), space: useFilteredSpace() }), {
    wrapper: inside ? wrapper : undefined,
  });

describe('ledger filter', () => {
  beforeEach(() => jest.mocked(useSpace).mockReturnValue(SPACE));

  it('hands the whole ledger over while nothing is picked', () => {
    const { result } = mount();

    expect(result.current.space).toMatchObject({
      expenses: SPACE.expenses,
      filtering: false,
      filteringIncomes: false,
    });
  });

  it('narrows the ledger for everyone under the provider', () => {
    const { result } = mount();
    act(() => result.current.setFilter({ ...NO_FILTER, name: 'alu' }));

    expect(result.current.space.expenses.map(({ id }) => id)).toEqual(['a']);
    expect(result.current.space.incomes).toEqual([]);
    expect(result.current.space).toMatchObject({
      filtering: true,
      filteringIncomes: true,
    });
  });

  it('shows the pick at once and filters the lists right after', () => {
    const seen: string[] = [];
    const { result } = renderHook(
      () => {
        const { filter, setFilter } = useLedgerFilter();
        const { expenses } = useFilteredSpace();
        seen.push(`${filter.name}:${expenses.length}`);
        return setFilter;
      },
      { wrapper },
    );
    act(() => result.current({ ...NO_FILTER, name: 'alu' }));

    expect(seen).toEqual([':2', 'alu:2', 'alu:1']);
  });

  it('drops a picked category that is no longer offered', () => {
    const { result } = mount();
    act(() =>
      result.current.setFilter({ ...NO_FILTER, categoryIds: ['home', 'gone'] }),
    );

    expect(result.current.filter.categoryIds).toEqual(['home']);
  });

  it('filters once however many readers there are', () => {
    const filter = jest.spyOn(filters, 'filterLedger');
    const { result, rerender } = mount();
    act(() => result.current.setFilter({ ...NO_FILTER, name: 'alu' }));
    filter.mockClear();
    rerender();

    expect(filter).not.toHaveBeenCalled();
    filter.mockRestore();
  });

  it('filters nothing outside the provider', () => {
    const { result } = mount(false);
    act(() => result.current.setFilter({ ...NO_FILTER, name: 'alu' }));

    expect(result.current.space.expenses).toHaveLength(2);
  });
});
