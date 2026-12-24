import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const opened = vi.hoisted(() => vi.fn());
vi.mock('../main', () => {
  opened();
  return {};
});

describe('the landing entry', () => {
  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = '<div id="landing"></div><div id="root"></div>';
  });
  afterEach(() => {
    delete document.documentElement.dataset.session;
  });

  it('does not load the app for a visitor', async () => {
    await import('./main');
    expect(document.getElementById('landing')).not.toBeNull();
    expect(opened).not.toHaveBeenCalled();
  });

  it('opens the app in its place for who has a session', async () => {
    document.documentElement.dataset.session = '';
    await import('./main');
    expect(document.getElementById('landing')).toBeNull();
    await vi.waitFor(() => expect(opened).toHaveBeenCalled());
  });
});
