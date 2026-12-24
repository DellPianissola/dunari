import { describe, expect, it, vi } from 'vitest';
import { appFallback } from './appFallback';

const HTML = 'text/html,application/xhtml+xml';

function served(url: string, accept = HTML): string | undefined {
  const request = { url, headers: { accept } };
  const next = vi.fn();
  appFallback(['/', '/privacidade'])(request as never, {} as never, next);
  expect(next).toHaveBeenCalledOnce();
  return request.url;
}

describe('the development fallback', () => {
  it.each(['/entrar', '/ano', '/redefinir-senha?x=1', '/xyz'])(
    'opens the app on %s',
    (url) => expect(served(url)).toBe('/app.html'),
  );

  it.each(['/', '/?utm=x', '/privacidade', '/favicon.svg', '/api/health'])(
    'leaves %s alone',
    (url) => expect(served(url)).toBe(url),
  );

  it('leaves what is not a page alone', () => {
    expect(served('/src/main', '*/*')).toBe('/src/main');
  });
});
