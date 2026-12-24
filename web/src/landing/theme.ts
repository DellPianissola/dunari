import type { ThemeName } from '../../../brand/theme';

export const SCHEME_KEY = 'mantine-color-scheme-value';
export const SCHEME_ATTRIBUTE = 'data-mantine-color-scheme';

const system = () => window.matchMedia('(prefers-color-scheme: dark)');

export function readTheme(): ThemeName {
  const chosen = document.documentElement.getAttribute(SCHEME_ATTRIBUTE);
  if (chosen === 'light' || chosen === 'dark') return chosen;
  return system().matches ? 'dark' : 'light';
}

export function watchTheme(changed: () => void): void {
  system().addEventListener('change', changed);
  new MutationObserver(changed).observe(document.documentElement, {
    attributeFilter: [SCHEME_ATTRIBUTE],
  });
}

function chooseTheme(theme: ThemeName): void {
  document.documentElement.setAttribute(SCHEME_ATTRIBUTE, theme);
  try {
    localStorage.setItem(SCHEME_KEY, theme);
  } catch {
    return;
  }
}

export function wireThemeButton(): void {
  const button = document.querySelector<HTMLButtonElement>('.site-theme');
  if (!button) return;
  const show = () => {
    const theme = readTheme();
    button.ariaPressed = String(theme === 'dark');
    button.dataset.theme = theme;
  };
  show();
  button.hidden = false;
  watchTheme(show);
  button.addEventListener('click', () => {
    chooseTheme(readTheme() === 'dark' ? 'light' : 'dark');
    show();
  });
}
