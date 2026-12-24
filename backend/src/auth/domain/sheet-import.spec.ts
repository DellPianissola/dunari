import { canImportSheets } from './sheet-import';

describe('canImportSheets', () => {
  it.each([
    ['paul@dunari.test', true],
    ['chani@dunari.test', true],
    ['stilgar@dunari.test', false],
  ])('answers %s with %p', (email, expected) => {
    expect(canImportSheets(email, 'Paul@dunari.test, chani@dunari.test')).toBe(
      expected,
    );
  });

  it('is closed to everyone by default', () => {
    expect(canImportSheets('paul@dunari.test', '')).toBe(false);
  });
});
