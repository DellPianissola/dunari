import { errorCode } from './error-code';

describe('errorCode', () => {
  it('gives the code of the error', () => {
    expect(errorCode(Object.assign(new Error('x'), { code: 'P2002' }))).toBe(
      'P2002',
    );
  });

  it.each([
    new Error('refused paul@dunari.test'),
    { code: 'refused paul@dunari.test' },
    { code: 42 },
    null,
    undefined,
  ])('says unknown for %p, never the message', (error) => {
    expect(errorCode(error)).toBe('unknown');
  });
});
