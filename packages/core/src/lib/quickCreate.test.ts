import { newName } from './quickCreate';

describe('newName', () => {
  it('starts the new one with what was typed', () => {
    expect(newName('  Nubank ', ['Itaú'])).toBe('Nubank');
  });

  it('starts empty when that name is already one of the choices', () => {
    expect(newName('nubank', ['Itaú', 'Nubank'])).toBe('');
    expect(newName('itau', ['Itaú'])).toBe('');
  });
});
