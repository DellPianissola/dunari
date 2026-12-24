import { appRelease, webRelease } from './version';

it('names the release of each piece', () => {
  expect(appRelease('1.0.0')).toBe('versão 1.0.0');
  expect(webRelease('1.0.0', '1.2.0')).toBe('web 1.0.0 · api 1.2.0');
  expect(webRelease('1.0.0', null)).toBe('web 1.0.0 · api —');
});
