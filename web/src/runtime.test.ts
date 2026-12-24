import { describe, expect, it, vi } from 'vitest';
import { webConfig } from './runtime';

describe('web runtime', () => {
  it('tells the core when the connection comes back', () => {
    const listener = vi.fn();
    const stop = webConfig.onReconnect?.(listener);

    window.dispatchEvent(new Event('online'));
    expect(listener).toHaveBeenCalledTimes(1);

    stop?.();
    window.dispatchEvent(new Event('online'));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
