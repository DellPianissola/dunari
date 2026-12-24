import links from '../../../../shared/account-links.json';
import { ACCOUNT_LINKS, accountLink } from './account-links';

describe('account links', () => {
  it('matches the shared contract', () => {
    expect(ACCOUNT_LINKS.confirmEmailPath).toBe(links.confirmEmailPath);
    expect(ACCOUNT_LINKS.resetPasswordPath).toBe(links.resetPasswordPath);
    expect(ACCOUNT_LINKS.tokenParam).toBe(links.tokenParam);
  });

  it.each(links.cases)('builds $link', ({ baseUrl, path, token, link }) => {
    expect(accountLink(baseUrl, path, token)).toBe(link);
  });

  it('carries the token only in the fragment', () => {
    const url = new URL(accountLink('https://dunari.test', '/x', 'a b&c'));
    expect(url.search).toBe('');
    expect(new URLSearchParams(url.hash.slice(1)).get('token')).toBe('a b&c');
  });
});
