import shared from '../../../../shared/account-links.json';
import { ACCOUNT_LINKS, tokenFromFragment } from './accountLinks';

describe('account links', () => {
  it('mirror the shared paths and parameter', () => {
    const { cases: _cases, ...links } = shared;
    expect(ACCOUNT_LINKS).toEqual(links);
  });

  it.each(shared.cases)('reads the token of $link', ({ link, path, token }) => {
    const url = new URL(link);

    expect(url.pathname).toBe(path);
    expect(url.search).toBe('');
    expect(tokenFromFragment(url.hash)).toBe(token);
  });

  it.each(['', '#', '#token=', '#other=abc'])(
    'finds no token in %p',
    (fragment) => {
      expect(tokenFromFragment(fragment)).toBeNull();
    },
  );

  it('reads the fragment with or without the hash sign', () => {
    expect(tokenFromFragment('token=abc')).toBe('abc');
    expect(tokenFromFragment('#x=1&token=abc')).toBe('abc');
  });
});
