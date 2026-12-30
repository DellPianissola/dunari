import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENTRY_TEXTS } from '@dunari/core/lib/entry';
import { LEGAL_LINKS } from '@dunari/core/lib/legalLinks';
import { planPrice } from '@dunari/core/lib/plans';
import { PATHS } from '../routes';
import { LEGAL_FILES, renderPage, type SiteSettings } from './render';

const SETTINGS: SiteSettings = {
  controller: 'Casa <Atreides> & $1',
  contactEmail: 'privacidade@dunari.test',
  publicUrl: 'https://dunari.test/',
};
const LEGAL_ROOT = '../legal';
const legalPages = Object.entries(LEGAL_FILES).map(([path, file]) => ({
  path,
  html: readFileSync(`${LEGAL_ROOT}/${file}`, 'utf-8'),
}));

const parse = (html: string) =>
  new DOMParser().parseFromString(html, 'text/html');

describe('the landing', () => {
  const page = renderPage('/index.html', null, SETTINGS);
  const body = parse(page.body);
  const head = parse(page.head);

  it('can be read without running any script', () => {
    expect(body.querySelector('h1')?.textContent).toBe(ENTRY_TEXTS.headline);
    expect(body.querySelectorAll('h2').length).toBeGreaterThan(2);
    expect(body.querySelector('script')).toBeNull();
  });

  it('leads to sign-up, sign-in and the legal pages', () => {
    const links = [...body.querySelectorAll('a')].map((link) =>
      link.getAttribute('href'),
    );
    expect(links).toEqual(
      expect.arrayContaining([
        PATHS.signUp,
        PATHS.signIn,
        ...Object.values(LEGAL_LINKS).map(({ path }) => path),
      ]),
    );
  });

  it('describes itself to a search engine and to a link preview', () => {
    const content = (property: string) =>
      head
        .querySelector(`meta[property="${property}"]`)
        ?.getAttribute('content');
    expect(content('og:title')).toContain(ENTRY_TEXTS.headline);
    expect(content('og:url')).toBe('https://dunari.test/');
    expect(content('og:image')).toBe('https://dunari.test/share.png');
  });

  it('names no address it was not given', () => {
    const { head: bare } = renderPage('/index.html', null, {});
    expect(bare).not.toContain('og:url');
    expect(bare).not.toContain('og:image');
    expect(bare).not.toContain('canonical');
  });
});

describe('the legal pages', () => {
  it('has a file and a shell for each public address', () => {
    const expected = Object.values(LEGAL_LINKS)
      .map(({ path }) => `${path.slice(1)}.html`)
      .sort();
    expect(readdirSync(LEGAL_ROOT).sort()).toEqual(expected);
    expect(Object.values(LEGAL_FILES).sort()).toEqual(expected);
    expect(readdirSync('.')).toEqual(expect.arrayContaining(expected));
  });

  it.each(legalPages)(
    '$path names who answers for the data',
    ({ path, html }) => {
      const { body, head } = renderPage(path, html, SETTINGS);
      const text = parse(body).body.textContent;
      expect(text).toContain(SETTINGS.controller);
      expect(text).toContain(SETTINGS.contactEmail);
      expect(body).not.toContain('{{');
      expect(head).toContain('· Dunari</title>');
    },
  );

  it.each(legalPages)('$path shows what is still missing', (page) => {
    const { body } = renderPage(page.path, page.html, {});
    expect(body).toContain('[responsável a definir]');
  });
});

describe('the terms', () => {
  it('charge what the plans charge', () => {
    const terms = readFileSync(`${LEGAL_ROOT}/termos.html`, 'utf-8');
    const plain = (text: string | null) => text?.replace(/\s/g, ' ');

    expect(plain(terms)).toContain(plain(planPrice('MONTHLY')));
    expect(plain(terms)).toContain(plain(planPrice('YEARLY')));
  });
});
