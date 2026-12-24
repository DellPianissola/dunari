import { webAddress } from './web-address';

describe('webAddress', () => {
  it.each([
    'https://dunari.test',
    'https://dunari.test/',
    'https://dunari.test//',
  ])('joins %s to a path with a single slash', (base) => {
    expect(webAddress(base, '/entrar')).toBe('https://dunari.test/entrar');
  });
});
