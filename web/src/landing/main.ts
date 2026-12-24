import { wireThemeButton } from './theme';

if (document.documentElement.dataset.session !== undefined) {
  document.getElementById('landing')?.remove();
  void import('../main');
} else {
  wireThemeButton();
  void import('./journey/journey').then(({ startJourney }) => startJourney());
}
