import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  destination,
  forgetNotice,
  navigate,
  notice,
  redirect,
  resolvePath,
  screenAt,
  usePath,
  useRoute,
} from './routes';

describe('routes', () => {
  beforeEach(() => window.history.replaceState(null, '', '/'));

  it('names the screen of each path and none for the rest', () => {
    expect(screenAt('/')).toBe('month');
    expect(screenAt('/lancamentos')).toBe('entries');
    expect(screenAt('/ano')).toBe('year');
    expect(screenAt('/entrar')).toBeNull();
    expect(screenAt('/xyz')).toBeNull();
  });

  it('pushes a new entry on navigate and tells whoever reads the path', () => {
    const { result } = renderHook(() => usePath());
    const entries = window.history.length;

    act(() => navigate('/ano'));

    expect(result.current).toBe('/ano');
    expect(window.history.length).toBe(entries + 1);
  });

  it('replaces the entry on redirect', () => {
    const entries = window.history.length;

    redirect('/lancamentos');

    expect(window.location.pathname).toBe('/lancamentos');
    expect(window.history.length).toBe(entries);
  });

  it('follows the browser back and forward', async () => {
    const { result } = renderHook(() => usePath());
    act(() => navigate('/ano'));

    window.history.back();
    await waitFor(() => expect(result.current).toBe('/'));

    window.history.forward();
    await waitFor(() => expect(result.current).toBe('/ano'));
  });

  it('sends a signed-in person away from unknown and sign-in paths', () => {
    expect(resolvePath('/xyz', true)).toBe('/');
    expect(resolvePath('/ano/', true)).toBe('/ano');
    expect(resolvePath('/entrar', true)).toBe('/');
    expect(resolvePath('/lancamentos', true)).toBe('/lancamentos');
  });

  it('sends a signed-out person to the sign-in path', () => {
    expect(resolvePath('/ano', false)).toBe('/entrar');
    expect(resolvePath('/xyz', false)).toBe('/entrar');
    expect(resolvePath('/cadastro', false)).toBe('/cadastro');
  });

  it('fixes the address of an unknown path without a new entry', () => {
    window.history.replaceState(null, '', '/xyz');
    const entries = window.history.length;

    const { result } = renderHook(() => useRoute(true));

    expect(result.current).toBe('/');
    expect(window.location.pathname).toBe('/');
    expect(window.history.length).toBe(entries);
  });

  it('leaves the address alone while the session is unknown', () => {
    window.history.replaceState(null, '', '/ano');

    const { result } = renderHook(() => useRoute(null));

    expect(result.current).toBe('/ano');
    expect(window.location.pathname).toBe('/ano');
  });

  it('keeps the deep link through sign-in and sign-up', () => {
    window.history.replaceState(null, '', '/ano');
    const { result, rerender } = renderHook(
      ({ signedIn }) => useRoute(signedIn),
      { initialProps: { signedIn: false } },
    );

    expect(result.current).toBe('/entrar');
    expect(window.location.pathname).toBe('/entrar');
    expect(destination()).toBe('/ano');

    act(() => navigate('/cadastro'));
    expect(destination()).toBe('/ano');

    rerender({ signedIn: true });
    expect(result.current).toBe('/ano');
    expect(window.location.pathname).toBe('/ano');
  });

  it('never returns to a path that is not a screen', () => {
    window.history.replaceState({ from: 'https://evil.test' }, '', '/entrar');

    expect(destination()).toBe('/');
  });

  it('shows a notice once', () => {
    navigate('/entrar', { notice: 'Conta criada.' });

    expect(notice()).toBe('Conta criada.');
    forgetNotice();

    expect(notice()).toBeNull();
    expect(window.location.pathname).toBe('/entrar');
  });
});
