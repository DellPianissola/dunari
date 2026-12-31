import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DepositView, ObjectiveView } from '@dunari/contracts/ledger';
import { spaceValue } from '../../../testing/fixtures';
import { renderUi } from '../../../testing/render';
import { ObjectivesCard } from './ObjectivesCard';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

const TRIP: ObjectiveView = {
  id: 'trip',
  name: 'Viagem',
  targetCents: 1000000,
  featured: true,
  deleted: false,
};
const CAR: ObjectiveView = {
  id: 'car',
  name: 'Carro',
  targetCents: 300000,
  featured: false,
  deleted: false,
};
const deposit = (patch: Partial<DepositView> = {}): DepositView => ({
  id: 'd1',
  objectiveId: 'trip',
  month: '2026-11',
  amountCents: 250000,
  deleted: false,
  ...patch,
});

function show(patch: Parameters<typeof spaceValue>[0] = {}) {
  const value = spaceValue({
    objectives: [CAR, TRIP],
    deposits: [
      deposit(),
      deposit({ id: 'd2', objectiveId: 'car', amountCents: 300000 }),
    ],
    ...patch,
  });
  space.current = value as never;
  renderUi(<ObjectivesCard month="2026-12" />);
  return value;
}

const item = (name: string) =>
  within(screen.getByText(name).closest('li') as HTMLElement);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const dialog = (name: string) => screen.findByRole('dialog', { name });

describe('ObjectivesCard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the featured objective first, with what was saved over the target', () => {
    show();

    expect(
      screen.getAllByRole('progressbar').map((bar) => bar.ariaLabel),
    ).toEqual(['Viagem', 'Carro']);
    const trip = item('Viagem');
    expect(
      trip.getByText('Em destaque · R$ 2.500,00 de R$ 10.000,00'),
    ).toBeVisible();
    expect(trip.getByText('Falta R$ 7.500,00')).toBeVisible();
    expect(trip.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '25',
    );
    expect(item('Carro').getByText('Objetivo alcançado')).toBeVisible();
  });

  it('creates an objective, featured when it is the first', async () => {
    const { saveObjective } = show({ objectives: [], deposits: [] });
    expect(screen.getByText('Nenhum objetivo ainda')).toBeVisible();
    fireEvent.click(button('Adicionar objetivo'));
    const form = within(await dialog('Novo objetivo'));

    expect(form.getByRole('button', { name: 'Informe o nome' })).toBeDisabled();
    fireEvent.change(form.getByLabelText('Nome'), {
      target: { value: ' Reforma ' },
    });
    fireEvent.change(form.getByLabelText('Valor alvo'), {
      target: { value: '5.000,00' },
    });
    expect(form.getByLabelText('Destacar na Visão mensal')).toBeChecked();
    fireEvent.click(form.getByRole('button', { name: 'Salvar objetivo' }));

    expect(saveObjective).toHaveBeenCalledWith(null, {
      name: 'Reforma',
      targetCents: 500000,
      featured: true,
    });
  });

  it('edits an objective and deletes it only after confirming', async () => {
    const { saveObjective, removeObjective } = show();
    fireEvent.click(button(/^Carro/));
    const form = within(await dialog('Editar objetivo'));

    fireEvent.click(form.getByLabelText('Destacar na Visão mensal'));
    fireEvent.click(form.getByRole('button', { name: 'Salvar objetivo' }));
    expect(saveObjective).toHaveBeenCalledWith('car', {
      name: 'Carro',
      targetCents: 300000,
      featured: true,
    });

    fireEvent.click(button(/^Carro/));
    const again = within(await dialog('Editar objetivo'));
    fireEvent.click(again.getByRole('button', { name: 'Excluir objetivo' }));
    expect(removeObjective).not.toHaveBeenCalled();
    fireEvent.click(again.getByRole('button', { name: 'Excluir' }));
    expect(removeObjective).toHaveBeenCalledWith('car');
  });

  it('adds a deposit in the month on screen', async () => {
    const { addDeposit } = show();
    fireEvent.click(button('Aportar: Viagem'));
    const form = within(await dialog('Aportes · Viagem'));

    expect(form.getByText('Aporte de Dezembro 2026')).toBeVisible();
    expect(
      form.getByRole('button', { name: 'Informe o valor' }),
    ).toBeDisabled();
    fireEvent.change(form.getByLabelText('Valor do aporte'), {
      target: { value: '150,00' },
    });
    fireEvent.click(form.getByRole('button', { name: 'Registrar aporte' }));

    expect(addDeposit).toHaveBeenCalledWith({
      objectiveId: 'trip',
      month: '2026-12',
      amountCents: 15000,
    });
  });

  it('lists the deposits of the objective and removes one', async () => {
    const { removeDeposit } = show();
    fireEvent.click(button('Aportar: Viagem'));
    const form = within(await dialog('Aportes · Viagem'));

    fireEvent.click(
      form.getByRole('button', {
        name: 'Excluir aporte: Novembro 2026 · R$\u00a02.500,00',
      }),
    );
    expect(removeDeposit).not.toHaveBeenCalled();
    fireEvent.click(
      form.getByRole('button', {
        name: 'Excluir: Novembro 2026 · R$\u00a02.500,00',
      }),
    );
    expect(removeDeposit).toHaveBeenCalledWith('d1');
  });
});
