import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
import './runtime';

const ASYNC_WAIT_MS = 5_000;
configure({ asyncUtilTimeout: ASYNC_WAIT_MS });

window.matchMedia ??= ((query: string) => ({
  matches: query.includes('prefers-reduced-motion'),
  media: query,
  onchange: null,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

window.scrollTo = () => {};

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

Element.prototype.scrollIntoView = () => {};
HTMLCanvasElement.prototype.getContext = () => null;
