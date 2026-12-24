import { reviewSetup } from './review-config';

const FULL = {
  REVIEW_EMAIL: ' Revisor@Dunari.test ',
  REVIEW_PASSWORD: 'arrakis2026',
};

describe('reviewSetup', () => {
  it('is off when neither is set', () => {
    expect(reviewSetup({})).toEqual({ kind: 'off' });
    expect(reviewSetup({ REVIEW_EMAIL: ' ', REVIEW_PASSWORD: '' })).toEqual({
      kind: 'off',
    });
  });

  it('normalizes the e-mail and keeps the password as given', () => {
    expect(reviewSetup(FULL)).toEqual({
      kind: 'on',
      credentials: { email: 'revisor@dunari.test', password: 'arrakis2026' },
    });
  });

  it.each([
    ['no password', { REVIEW_PASSWORD: '' }],
    ['no e-mail', { REVIEW_EMAIL: '' }],
    ['a malformed e-mail', { REVIEW_EMAIL: 'revisor' }],
    ['a weak password', { REVIEW_PASSWORD: 'arrakis' }],
  ])('refuses %s', (_, over) => {
    expect(reviewSetup({ ...FULL, ...over }).kind).toBe('invalid');
  });
});
