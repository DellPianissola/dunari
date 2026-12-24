import { DEFAULT_CATEGORIES } from '../spaces/domain/default-categories';
import { SampleDataError } from './failure';
import { sampleLedger, type SampleSpace } from './sample-ledger';

const NOW = new Date('2026-12-24T12:00:00.000Z');
const SPACE: SampleSpace = {
  spaceId: 'space',
  members: ['paul'],
  categories: DEFAULT_CATEGORIES.map(({ name }) => ({ id: name, name })),
  changeSeq: 3,
};

describe('sampleLedger', () => {
  it('gives someone alone one income of each name a month', () => {
    const { incomes } = sampleLedger(SPACE, NOW, 1);
    const entries = incomes.map(
      ({ name, month }) => `${month.toISOString()} ${name}`,
    );
    expect(new Set(entries).size).toBe(entries.length);
    expect(new Set(incomes.map(({ memberId }) => memberId))).toEqual(
      new Set(['paul']),
    );
  });

  it('splits the entries between two members', () => {
    const { incomes, expenses } = sampleLedger(
      { ...SPACE, members: ['paul', 'chani'] },
      NOW,
      1,
    );
    const salaries = incomes.filter(({ name }) => name === 'Salário');
    expect(salaries.map(({ memberId }) => memberId).slice(0, 2)).toEqual([
      'paul',
      'chani',
    ]);
    expect(new Set(expenses.map(({ spentById }) => spentById))).toEqual(
      new Set(['paul', 'chani', null]),
    );
  });

  it('repeats the year without launching the recurring ones again', () => {
    const { expenses } = sampleLedger(SPACE, NOW, 2);
    expect(expenses.filter(({ name }) => name === 'Aluguel')).toHaveLength(1);
    expect(
      expenses.filter(({ name }) => name === 'Mercado do mês'),
    ).toHaveLength(24);
  });

  it('puts money aside only up to the current month', () => {
    const march = sampleLedger(SPACE, new Date('2026-03-10T12:00:00Z'), 2);
    expect(march.contributions).toHaveLength(3);
    expect(march.deposits).toHaveLength(3);
  });

  it('names the category it does not find', () => {
    expect(() => sampleLedger({ ...SPACE, categories: [] }, NOW, 1)).toThrow(
      SampleDataError,
    );
  });
});
