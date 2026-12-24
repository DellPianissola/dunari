import type { Connect } from 'vite';

export const APP_PAGE = '/app.html';

const isPage = (path: string) => !/\.[a-z0-9]+$/i.test(path);

export function appFallback(sitePaths: string[]): Connect.NextHandleFunction {
  return (request, _response, next) => {
    const path = (request.url ?? '/').split('?')[0];
    const asksForPage = request.headers.accept?.includes('text/html');
    const internal = path.startsWith('/@') || path.startsWith('/api/');
    if (asksForPage && isPage(path) && !internal && !sitePaths.includes(path)) {
      request.url = APP_PAGE;
    }
    next();
  };
}
