import { nextReset, spentTokens, usageMonth } from './usage';

describe('assistant usage', () => {
  it('counts every token the request was billed for', () => {
    expect(
      spentTokens({
        input_tokens: 10,
        output_tokens: 20,
        cache_creation_input_tokens: 300,
        cache_read_input_tokens: 4000,
      }),
    ).toBe(4330);
  });

  it('counts a request that touched no cache', () => {
    expect(
      spentTokens({
        input_tokens: 10,
        output_tokens: 20,
        cache_creation_input_tokens: null,
        cache_read_input_tokens: null,
      }),
    ).toBe(30);
  });

  it('files usage under the first day of the UTC month', () => {
    expect(usageMonth(new Date('2026-12-31T23:59:59.999Z'))).toEqual(
      new Date('2026-12-01T00:00:00.000Z'),
    );
  });

  it('resets on the first day of the next month', () => {
    expect(nextReset(new Date('2026-12-28T12:00:00.000Z'))).toBe('2027-01-01');
    expect(nextReset(new Date('2026-02-10T00:00:00.000Z'))).toBe('2026-03-01');
  });
});
