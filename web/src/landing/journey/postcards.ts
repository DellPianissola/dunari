import { readTheme, watchTheme } from '../theme';
import { cellAt } from './figures';
import { freshTrail } from './footprints';
import { lightAt } from './palette';
import { paintScene, sizeCanvas } from './picture';
import { planRoute, type Route, type StopKey } from './route';
import { shapeTerrain } from './terrain';

export function postcards(route: Route): Partial<Record<StopKey, number>> {
  const { hero, month, statement, installments, year, guide, together } =
    route.stops;
  const { height } = route.view;
  return {
    hero: hero.scroll,
    month: month.scroll,
    statement: statement.scroll,
    installments: installments.scroll + height * 0.7,
    year: year.scroll,
    guide: guide.scroll,
    together: together.scroll + height * 0.55,
  };
}

export function hangPostcards(): void {
  const sections = document.querySelectorAll<HTMLElement>('[data-chapter]');
  const paint = () => {
    for (const section of sections) {
      const view = { width: section.clientWidth, height: section.clientHeight };
      const route = planRoute(view);
      const scroll = postcards(route)[section.dataset.chapter as StopKey];
      if (scroll === undefined) continue;
      const canvas =
        section.querySelector('canvas') ?? document.createElement('canvas');
      const pen = canvas.getContext('2d');
      if (!pen) return;
      canvas.ariaHidden = 'true';
      section.prepend(canvas);
      sizeCanvas(canvas, pen, view);
      const theme = readTheme();
      paintScene({
        pen,
        route,
        terrain: shapeTerrain(route),
        scroll,
        camera: route.camera(scroll),
        light: lightAt(route, scroll, theme),
        theme,
        time: 1,
        gait: {
          pace: 1,
          facing: 1,
          trail: freshTrail(cellAt(route, scroll), 1),
          wormHeading: 1,
        },
      });
    }
    document.documentElement.dataset.postcards = '';
  };
  paint();
  void document.fonts?.ready.then(paint);
  watchTheme(paint);
  window.addEventListener('resize', paint);
}
