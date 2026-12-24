import { fireEvent, screen } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderPage } from '../prerender/render';
import { SITE_TEXTS } from './texts';
import {
  readTheme,
  SCHEME_ATTRIBUTE,
  SCHEME_KEY,
  watchTheme,
  wireThemeButton,
} from './theme';

const root = document.documentElement;
const button = () => screen.getByRole('button', { name: SITE_TEXTS.darkTheme });

function systemIsDark(matches: boolean): void {
  vi.stubGlobal('matchMedia', () => ({
    matches,
    addEventListener: () => undefined,
  }));
}

describe.each([
  ['landing', '/index.html', null],
  ['legal page', '/termos.html', '<h1>Termos</h1>'],
])('the theme button on the %s', (_, file, legal) => {
  beforeEach(() => {
    systemIsDark(true);
    document.body.innerHTML = renderPage(file, legal, {}).body;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
    root.removeAttribute(SCHEME_ATTRIBUTE);
  });

  it('stays hidden until the script can answer it', () => {
    expect(document.querySelector<HTMLElement>('.site-theme')?.hidden).toBe(
      true,
    );
    wireThemeButton();
    expect(button().ariaPressed).toBe('true');
  });

  it('swaps the theme of the system and keeps the choice for the app', () => {
    wireThemeButton();
    fireEvent.click(button());
    expect(readTheme()).toBe('light');
    expect(localStorage.getItem(SCHEME_KEY)).toBe('light');
    expect(button().ariaPressed).toBe('false');
    fireEvent.click(button());
    expect(localStorage.getItem(SCHEME_KEY)).toBe('dark');
  });

  it('still swaps where the browser refuses to store', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    wireThemeButton();
    fireEvent.click(button());
    expect(readTheme()).toBe('light');
  });

  it('tells the landscape about the new theme', async () => {
    const changed = vi.fn();
    watchTheme(changed);
    wireThemeButton();
    fireEvent.click(button());
    await vi.waitFor(() => expect(changed).toHaveBeenCalled());
  });
});
