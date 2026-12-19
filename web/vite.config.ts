import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const workspaceRoot = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_API ?? 'http://localhost:3100',
        changeOrigin: false,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
    // The browser reaches the container through a published port that is not Vite's own.
    hmr: process.env.VITE_HMR_PORT
      ? { clientPort: Number(process.env.VITE_HMR_PORT) }
      : undefined,
    fs: {
      allow: [workspaceRoot],
    },
    // Windows bind mounts send no file events; a tighter interval burns the container's CPU.
    watch: process.env.VITE_DEV_POLL
      ? { usePolling: true, interval: 1000, binaryInterval: 3000 }
      : undefined,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
});
