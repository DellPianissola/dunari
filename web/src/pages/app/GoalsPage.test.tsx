import { useState } from 'react';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  contribution,
  expense,
  goal,
  income,
  spaceValue,
} from '../../../testing/fixtures';
import { renderUi } from '../../../testing/render';
import { GoalsPage } from './GoalsPage';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

const RESERVE = goal();
const TREASURY = goal({
  id: 'g2',
  name: 'Tesouro',
  fixedCents: 10000,
  percentBps: 1000,
});

function show(patch: Parameters<typeof spaceValue>[0] = {}) {
  const value = spaceValue({
    goals: [RESERVE, TREASURY],
    contributions: [contribution()],
    incomes: [income()],
    expenses: [expense({ totalCents: 300000 })],
    ...patch,
  });
  space.current = value as never;
  const onMonth = vi.fn();
  const view = renderUi(<GoalsPage month="2026-12" onMonth={onMonth} />);
  return { ...value, ...view, onMonth };
}

const item = (name: string) =>
  screen.getByText(name).closest('li') as HTMLElement;

describe('GoalsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 15));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('adds up what was planned, what was done and what is left after it', () => {
    const { container } = show();
    const figures = [
      ...container.querySelectorAll('.dunari-stat .dunari-figure'),
    ].map((figure) => figure.textContent);

    expect(figures).toEqual([
      'R$\u00a01.100,00',
      'R$\u00a0200,00',
      'R$\u00a01.800,00',
    ]);
    expect(screen.getByText('18% do planejado')).toBeVisible();
  });

  it('lists each goal with the rule and the progress', () => {
    show();

    const invest = within(item('Tesouro'));
    expect(
      invest.getByText('R$ 100,00 + 10% das entradas · Todo mês'),
    ).toBeVisible();
    expect(invest.getByText('R$ 600,00')).toBeVisible();
    const save = within(item('Reserva'));
    expect(save.getByRole('progressbar', { name: 'Reserva' })).toHaveAttribute(
      'aria-valuenow',
      '40',
    );
  });

  it('saves what was set aside when the field loses focus', () => {
    const { setGoalDone } = show();
    const field = screen.getByLabelText('Quanto você já separou: Reserva');

    expect(field).toHaveValue('200,00');
    fireEvent.change(field, { target: { value: '350' } });
    fireEvent.blur(field);

    expect(setGoalDone).toHaveBeenCalledWith(RESERVE.id, '2026-12', 35000);
  });

  it('takes a value that arrives while the field has the focus, without saving over it', () => {
    let refresh = () => {};
    function Host() {
      const [, setCount] = useState(0);
      refresh = () => setCount((count) => count + 1);
      return <GoalsPage month="2026-12" onMonth={() => {}} />;
    }
    const setGoalDone = vi.fn();
    const arrive = (amountCents: number) => {
      space.current = spaceValue({
        goals: [RESERVE],
        contributions: [contribution({ amountCents })],
        setGoalDone,
      }) as never;
    };
    arrive(20000);
    renderUi(<Host />);
    const field = screen.getByLabelText('Quanto você já separou: Reserva');

    fireEvent.focus(field);
    arrive(40000);
    act(() => refresh());
    fireEvent.blur(field);

    expect(field).toHaveValue('400,00');
    expect(setGoalDone).not.toHaveBeenCalled();
  });

  it('puts back what it had when the amount cannot be read', () => {
    const { setGoalDone } = show();
    const field = screen.getByLabelText('Quanto você já separou: Reserva');

    fireEvent.change(field, { target: { value: 'abc' } });
    fireEvent.blur(field);

    expect(field).toHaveValue('200,00');
    expect(setGoalDone).not.toHaveBeenCalled();
  });

  it('marks a goal as met with one click, and says so once it is', () => {
    const { setGoalDone } = show({
      contributions: [contribution({ amountCents: 50000 })],
    });

    expect(within(item('Reserva')).getByText('Meta cumprida')).toBeVisible();
    fireEvent.click(
      within(item('Tesouro')).getByRole('button', {
        name: 'Marcar como cumprida',
      }),
    );
    expect(setGoalDone).toHaveBeenCalledWith(TREASURY.id, '2026-12', 60000);
  });

  it('invites to the first goal when there is none', () => {
    show({ goals: [], contributions: [] });

    expect(screen.queryByText(/O que guardar no mês/)).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: 'Informação: Metas do mês' }),
    );

    expect(screen.getByText(/O que guardar no mês/)).toBeVisible();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('creates a goal with a fixed part and a share of the incomes', async () => {
    const { saveGoal } = show();

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar meta' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(
      dialog.getByRole('group', { name: 'Quanto por mês' }),
    ).toBeInTheDocument();
    expect(
      dialog.getByRole('button', { name: 'Informe o nome' }),
    ).toBeDisabled();
    fireEvent.change(dialog.getByLabelText('Nome'), {
      target: { value: 'Viagem' },
    });
    fireEvent.change(dialog.getByLabelText('Valor fixo'), {
      target: { value: '200' },
    });
    fireEvent.change(dialog.getByLabelText('% das entradas'), {
      target: { value: '5' },
    });
    expect(dialog.getByText('R$ 450,00')).toBeVisible();
    fireEvent.click(dialog.getByRole('button', { name: 'Salvar meta' }));

    expect(saveGoal).toHaveBeenCalledWith(
      null,
      {
        name: 'Viagem',
        fixedCents: 20000,
        percentBps: 500,
        startMonth: '2026-12',
        endMonth: '2026-12',
      },
      '2026-12',
    );
  });

  it('repeats a goal up to a chosen month', async () => {
    const { saveGoal } = show();

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar meta' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('Nome'), {
      target: { value: 'Casa' },
    });
    fireEvent.change(dialog.getByLabelText('% das entradas'), {
      target: { value: '10' },
    });
    expect(dialog.queryByLabelText('Último mês')).toBeNull();
    fireEvent.click(dialog.getByRole('radio', { name: 'Até outro mês' }));
    fireEvent.click(dialog.getByRole('textbox', { name: 'Último mês' }));
    fireEvent.click(screen.getByRole('option', { name: 'Março 2027' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Salvar meta' }));

    expect(saveGoal).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ endMonth: '2027-03' }),
      '2026-12',
    );
  });

  it('says that a month that has passed changes alone', async () => {
    vi.setSystemTime(new Date(2027, 1, 10));
    show();

    fireEvent.click(screen.getByRole('button', { name: /Tesouro/ }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/muda só em dezembro 2026/)).toBeVisible();
    expect(dialog.queryByRole('radio', { name: 'Todo mês' })).toBeNull();
    expect(
      dialog.getByRole('button', { name: 'Tirar deste mês' }),
    ).toBeVisible();
  });

  it('edits a goal and ends it only after a confirmation', async () => {
    const { endGoal } = show();

    fireEvent.click(screen.getByRole('button', { name: /Tesouro/ }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByLabelText('% das entradas')).toHaveValue('10');
    fireEvent.click(dialog.getByRole('button', { name: 'Encerrar meta' }));
    expect(endGoal).not.toHaveBeenCalled();
    expect(dialog.getByText(/para de valer a partir deste mês/)).toBeVisible();
    fireEvent.click(dialog.getByRole('button', { name: 'Encerrar' }));

    expect(endGoal).toHaveBeenCalledWith(TREASURY, '2026-12');
  });

  it('gives the year in a table for who cannot see the bars', () => {
    show();

    const table = within(screen.getByRole('table', { name: 'No ano' }));
    expect(table.getAllByRole('row')).toHaveLength(13);
    expect(
      within(table.getByRole('row', { name: /^Dezembro/ })).getAllByRole(
        'cell',
      ),
    ).toHaveLength(2);
  });

  it('walks the months', () => {
    const { onMonth } = show();
    fireEvent.click(screen.getByRole('button', { name: 'Mês seguinte' }));
    expect(onMonth).toHaveBeenCalledWith('2027-01');
  });
});
