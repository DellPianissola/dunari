import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { type LedgerFilter, NO_FILTER } from '@dunari/core/lib/filters';
import { METHODS, SHARED, spaceValue } from '../../testing/fixtures';
import { renderUi } from '../../testing/render';
import { FilterBar } from './FilterBar';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

function show(filter: Partial<LedgerFilter> = {}, shared = true) {
  space.current = spaceValue(shared ? { space: SHARED } : {}) as never;
  const onFilter = vi.fn();
  renderUi(
    <FilterBar filter={{ ...NO_FILTER, ...filter }} onFilter={onFilter} />,
  );
  return onFilter;
}

const open = () =>
  fireEvent.click(screen.getByRole('button', { name: /^Filtros/ }));

describe('FilterBar', () => {
  it('searches by name and clears the search', () => {
    const onFilter = show({ name: 'fei' });

    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar por nome' }), {
      target: { value: 'feira' },
    });
    expect(onFilter).toHaveBeenLastCalledWith({ ...NO_FILTER, name: 'feira' });

    fireEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(onFilter).toHaveBeenLastCalledWith(NO_FILTER);
  });

  it('adds and removes a category, archived ones included', async () => {
    const onFilter = show({ categoryIds: ['home'] });

    open();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Antiga' }));
    expect(onFilter).toHaveBeenLastCalledWith({
      ...NO_FILTER,
      categoryIds: ['home', 'old'],
    });

    fireEvent.click(screen.getByRole('checkbox', { name: 'Moradia' }));
    expect(onFilter).toHaveBeenLastCalledWith({
      ...NO_FILTER,
      categoryIds: [],
    });
  });

  it('picks a payment kind and a person', async () => {
    const onFilter = show();

    open();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Todo mês' }));
    expect(onFilter).toHaveBeenLastCalledWith({
      ...NO_FILTER,
      kinds: ['RECURRING'],
    });

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Os dois' }));
    expect(onFilter).toHaveBeenLastCalledWith({
      ...NO_FILTER,
      spenderIds: ['everyone'],
    });
  });

  it('picks what it was paid with, archived ones included, and offers none without any', async () => {
    space.current = spaceValue({ paymentMethods: METHODS }) as never;
    const onFilter = vi.fn();
    const view = renderUi(<FilterBar filter={NO_FILTER} onFilter={onFilter} />);

    open();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Cheque' }));
    expect(onFilter).toHaveBeenLastCalledWith({
      ...NO_FILTER,
      paidWithIds: ['check'],
    });

    view.unmount();
    show();
    open();
    await screen.findByRole('group', { name: 'Categoria' });
    expect(screen.queryByRole('group', { name: 'Pago com' })).toBeNull();
  });

  it('counts the options picked, whatever the group', () => {
    show({ name: 'x', kinds: ['ONE_OFF', 'RECURRING'], categoryIds: ['home'] });

    expect(screen.getByRole('button', { name: /^Filtros/ })).toHaveTextContent(
      'Filtros3',
    );
  });

  it('offers no person filter to someone alone in the space', async () => {
    show({}, false);

    open();
    expect(
      await screen.findByRole('group', { name: 'Categoria' }),
    ).toBeVisible();
    expect(screen.queryByRole('group', { name: 'Pessoa' })).toBeNull();
  });

  it('clears everything at once, and only when there is something to clear', async () => {
    const onFilter = show({ name: 'a', kinds: ['ONE_OFF'] });

    open();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Limpar filtros' }),
    );
    expect(onFilter).toHaveBeenLastCalledWith(NO_FILTER);
  });

  it('has nothing to clear when nothing is filtered', async () => {
    show();

    open();
    expect(
      await screen.findByRole('button', { name: 'Limpar filtros' }),
    ).toBeDisabled();
  });
});
