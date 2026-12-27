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

  it('keeps a preference in the browser, apart from what else is there', async () => {
    window.localStorage.setItem('other', 'kept');

    await webConfig.preferences?.write('seen', '1');
    expect(await webConfig.preferences?.read('seen')).toBe('1');

    await webConfig.preferences?.clear();
    expect(await webConfig.preferences?.read('seen')).toBeNull();
    expect(window.localStorage.getItem('other')).toBe('kept');
  });
});
