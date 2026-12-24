import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { createServer, type Plugin, type ViteDevServer } from 'vite';
import { APP_PAGE, appFallback } from './appFallback';
import type { SiteSettings } from './render';

const WEB_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const LEGAL_ROOT = new URL('../../../legal/', import.meta.url);
const RENDERER = '/src/prerender/render.tsx';

type Renderer = typeof import('./render');

export function prerender(settings: SiteSettings, sitePaths: string[]): Plugin {
  let dev: ViteDevServer | null = null;
  let loading: Promise<ViteDevServer> | null = null;

  const renderer = async (): Promise<Renderer> => {
    loading ??= dev
      ? Promise.resolve(dev)
      : createServer({
          root: WEB_ROOT,
          configFile: false,
          appType: 'custom',
          logLevel: 'error',
          server: { middlewareMode: true, hmr: false, ws: false, watch: null },
          optimizeDeps: { noDiscovery: true },
          plugins: [react()],
        });
    return (await loading).ssrLoadModule(RENDERER) as Promise<Renderer>;
  };

  return {
    name: 'dunari-prerender',
    configureServer(server) {
      dev = server;
      server.middlewares.use(appFallback(sitePaths));
    },
    configurePreviewServer(server) {
      server.middlewares.use(appFallback(sitePaths));
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html, { path }) {
        if (path === APP_PAGE) return html;
        const { LEGAL_FILES, renderPage } = await renderer();
        const legal = LEGAL_FILES[path];
        const page = renderPage(
          path,
          legal ? await readFile(new URL(legal, LEGAL_ROOT), 'utf-8') : null,
          settings,
        );
        return html
          .replace('<!--head-->', () => page.head)
          .replace('<!--body-->', () => page.body);
      },
    },
    async closeBundle() {
      if (!dev) await (await loading)?.close();
      loading = null;
    },
  };
}
