import names from '../../../../shared/names.json';
import { compareText, counted, plainText } from './text';

describe('plainText', () => {
  it.each(names.same)('reads %p and %p as the same name', (a, b) => {
    expect(plainText(a)).toBe(plainText(b));
  });

  it.each(names.different)('keeps %p and %p apart', (a, b) => {
    expect(plainText(a)).not.toBe(plainText(b));
  });
});

describe('counted', () => {
  it('picks the singular only for one', () => {
    expect(counted(1, 'gasto', 'gastos')).toBe('1 gasto');
    expect(counted(0, 'gasto', 'gastos')).toBe('0 gastos');
    expect(counted(12, 'gasto', 'gastos')).toBe('12 gastos');
  });
});

describe('compareText', () => {
  it('orders names the way pt-BR reads them', () => {
    const names = ['Zebra', 'água', 'Abacate', 'ábaco', 'Luz', 'açaí'];
    expect([...names].sort(compareText)).toEqual(
      [...names].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    );
    expect([...names].sort(compareText)[0]).toBe('Abacate');
  });
});
