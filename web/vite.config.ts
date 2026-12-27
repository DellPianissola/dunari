import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { LEGAL_LINKS } from '../packages/core/src/lib/legalLinks';
import { prerender } from './src/prerender/plugin';

const workspaceRoot = fileURLToPath(new URL('..', import.meta.url));
const { version } = JSON.parse(
  readFileSync(new URL('package.json', import.meta.url), 'utf-8'),
) as { version: string };
const page = (name: string) =>
  fileURLToPath(new URL(`${name}.html`, import.meta.url));
const legalPaths = Object.values(LEGAL_LINKS).map(({ path }) => path);

export default defineConfig({
  plugins: [
    react(),
    prerender(
      {
        controller: process.env.LEGAL_CONTROLLER_NAME,
        contactEmail: process.env.LEGAL_CONTACT_EMAIL,
        publicUrl: process.env.WEB_PUBLIC_URL,
      },
      ['/', ...legalPaths],
    ),
  ],
  define: { __WEB_VERSION__: JSON.stringify(version) },
  build: {
    rollupOptions: {
      input: ['index', 'app', ...legalPaths.map((path) => path.slice(1))].map(
        page,
      ),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_API ?? 'http://localhost:3100',
        changeOrigin: false,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
    port: process.env.VITE_DEV_PORT
      ? Number(process.env.VITE_DEV_PORT)
      : undefined,
    strictPort: Boolean(process.env.VITE_DEV_PORT),
    fs: {
      allow: [workspaceRoot],
    },
    watch: process.env.VITE_DEV_POLL
      ? { usePolling: true, interval: 1000, binaryInterval: 3000 }
      : undefined,
  },
  test: {
    environment: 'jsdom',
    testTimeout: 15_000,
    globals: true,
    unstubGlobals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
});
