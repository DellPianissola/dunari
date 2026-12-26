import type {
  DepositView,
  ObjectiveView,
  OpeningBalanceView,
} from '@dunari/contracts/ledger';
import limits from '../../../../shared/ledger.json';
import {
  buildDeposit,
  buildObjective,
  buildOpening,
  countedOpening,
  emptyObjectiveForm,
  featuredObjective,
  objectiveFormOf,
  objectiveProgress,
  objectiveRows,
  openingFormOf,
  openingOf,
} from './objectives';

const objective = (over: Partial<ObjectiveView> = {}): ObjectiveView => ({
  id: 'trip',
  name: 'Viagem',
  targetCents: 1000000,
  featured: false,
  deleted: false,
  ...over,
});

const deposit = (over: Partial<DepositView> = {}): DepositView => ({
  id: 'd1',
  objectiveId: 'trip',
  month: '2026-11',
  amountCents: 250000,
  deleted: false,
  ...over,
});

describe('objectiveRows', () => {
  const car = objective({ id: 'car', name: 'Carro', targetCents: 300000 });
  const house = objective({ id: 'house', name: 'Casa', featured: true });

  it('sums the deposits of each objective over its target', () => {
    const [row] = objectiveRows(
      [objective()],
      [
        deposit(),
        deposit({ id: 'd2', month: '2026-12', amountCents: 83333 }),
        deposit({ id: 'd3', objectiveId: 'car' }),
        deposit({ id: 'd4', deleted: true }),
      ],
    );
    expect(row).toMatchObject({
      savedCents: 333333,
      leftCents: 666667,
      percent: 33,
      reached: false,
    });
    expect(row.deposits.map((item) => item.id)).toEqual(['d2', 'd1']);
    expect(objectiveProgress(row)).toBe(
      'R$\u00a03.333,33 de R$\u00a010.000,00',
    );
  });

  it('stops at the target when more than it was saved', () => {
    const [row] = objectiveRows(
      [car],
      [deposit({ objectiveId: 'car', amountCents: 400000 })],
    );
    expect(row).toMatchObject({ leftCents: 0, percent: 100, reached: true });
  });

  it('lists the featured one first, then by name, without the deleted', () => {
    const rows = objectiveRows(
      [objective(), car, house, objective({ id: 'x', deleted: true })],
      [],
    );
    expect(rows.map((row) => row.objective.id)).toEqual([
      'house',
      'car',
      'trip',
    ]);
    expect(featuredObjective(rows)?.objective.id).toBe('house');
  });

  it('features none when none is marked', () => {
    expect(featuredObjective(objectiveRows([objective(), car], []))).toBeNull();
    expect(featuredObjective([])).toBeNull();
  });
});

describe('objective form', () => {
  it('features the first objective of the space and not the next ones', () => {
    expect(emptyObjectiveForm([])).toEqual({
      name: '',
      target: '',
      featured: true,
    });
    expect(emptyObjectiveForm([objective()]).featured).toBe(false);
    expect(emptyObjectiveForm([objective({ deleted: true })]).featured).toBe(
      true,
    );
  });

  it('loads the objective being edited', () => {
    expect(objectiveFormOf(objective({ featured: true }))).toEqual({
      name: 'Viagem',
      target: '10.000,00',
      featured: true,
    });
  });

  it.each([
    [{ name: ' ', target: '10', featured: false }, 'Informe o nome'],
    [
      {
        name: 'x'.repeat(limits.nameMaxLength + 1),
        target: '10',
        featured: false,
      },
      `Nome com até ${limits.nameMaxLength} caracteres`,
    ],
    [{ name: 'Viagem', target: '', featured: false }, 'Informe o valor alvo'],
    [{ name: 'Viagem', target: '0', featured: false }, 'Informe o valor alvo'],
    [
      { name: 'Viagem', target: 'dez', featured: false },
      'Informe o valor alvo',
    ],
  ])('says what is missing in %j', (values, missing) => {
    expect(buildObjective(values)).toEqual({ missing });
  });

  it('builds the fields with the name trimmed', () => {
    expect(
      buildObjective({ name: ' Viagem ', target: '10.000,00', featured: true }),
    ).toEqual({
      fields: { name: 'Viagem', targetCents: 1000000, featured: true },
    });
  });
});

describe('deposit', () => {
  it('needs an amount above zero', () => {
    expect(buildDeposit('', 'trip', '2026-12')).toEqual({
      missing: 'Informe o valor',
    });
    expect(buildDeposit('-5', 'trip', '2026-12')).toEqual({
      missing: 'Informe o valor',
    });
  });

  it('goes to the objective in the month on screen', () => {
    expect(buildDeposit('1.250,50', 'trip', '2026-12')).toEqual({
      fields: { objectiveId: 'trip', month: '2026-12', amountCents: 125050 },
    });
  });
});

describe('opening balance', () => {
  const opening = (
    over: Partial<OpeningBalanceView> = {},
  ): OpeningBalanceView => ({
    id: 'o1',
    month: '2026-06',
    amountCents: -150000,
    deleted: false,
    ...over,
  });

  it('is the one live row of the space, if any', () => {
    expect(
      openingOf([opening({ deleted: true }), opening({ id: 'o2' })]),
    ).toEqual(opening({ id: 'o2' }));
    expect(openingOf([])).toBeNull();
  });

  it('stays out of the accumulated balance while a filter is on', () => {
    const view = {
      openingBalances: [opening()],
      filtering: false,
      filteringIncomes: false,
    };
    expect(countedOpening(view)).toEqual(opening());
    expect(countedOpening({ ...view, filtering: true })).toBeNull();
    expect(countedOpening({ ...view, filteringIncomes: true })).toBeNull();
  });

  it('loads what was saved, with the sign', () => {
    expect(openingFormOf(opening())).toEqual({ amount: '-1.500,00' });
    expect(openingFormOf(opening({ amountCents: 0 }))).toEqual({
      amount: '0,00',
    });
    expect(openingFormOf(null)).toEqual({ amount: '' });
  });

  it.each(['', 'abc', '1,234', '9999999999'])('refuses %j', (amount) => {
    expect(buildOpening({ amount }, '2026-06')).toEqual({
      missing: 'Informe o saldo',
    });
  });

  it.each([
    ['1.500,00', 150000],
    ['-1.500,00', -150000],
    ['- 20', -2000],
    ['0', 0],
  ])('takes %j in the month on screen', (amount, amountCents) => {
    expect(buildOpening({ amount }, '2026-06')).toEqual({
      fields: { month: '2026-06', amountCents },
    });
  });
});
