import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { restoreMotion, stubMotion } from '../../testing/motion';
import { navigate, usePath } from '../routes';
import { travel } from './travel';

function stubTransitions() {
  const start = vi.fn((update: () => void) => {
    update();
    return { ready: Promise.resolve(), finished: new Promise(() => {}) };
  });
  Object.assign(document, { startViewTransition: start });
  return start;
}

const direction = () => document.documentElement.dataset.travel;

describe('travel', () => {
  afterEach(() => {
    Reflect.deleteProperty(document, 'startViewTransition');
    delete document.documentElement.dataset.travel;
    window.history.replaceState(null, '', '/');
    restoreMotion();
  });

  it('changes at once where the browser has no transitions', () => {
    stubMotion();
    const change = vi.fn();
    travel(true, change);
    expect(change).toHaveBeenCalledTimes(1);
    expect(direction()).toBeUndefined();
  });

  it('changes at once for whoever asked for less motion', () => {
    stubMotion(false);
    const start = stubTransitions();
    const change = vi.fn();
    travel(true, change);
    expect(change).toHaveBeenCalledTimes(1);
    expect(start).not.toHaveBeenCalled();
  });

  it('goes forward and back by the order of the screens', () => {
    stubMotion();
    stubTransitions();
    navigate('/metas');
    expect(window.location.pathname).toBe('/metas');
    expect(direction()).toBe('forward');
    navigate('/lancamentos');
    expect(direction()).toBe('back');
  });

  it('leaves the sign-in card to its own motion', () => {
    stubMotion();
    navigate('/entrar');
    const start = stubTransitions();
    navigate('/cadastro');
    expect(window.location.pathname).toBe('/cadastro');
    expect(start).not.toHaveBeenCalled();
  });

  it('leaves the gesture of the browser alone', () => {
    stubMotion();
    const { result } = renderHook(() => usePath());
    act(() => navigate('/metas'));
    const start = stubTransitions();
    window.history.replaceState(null, '', '/');
    const event = new PopStateEvent('popstate');
    Object.assign(event, { hasUAVisualTransition: true });
    act(() => void window.dispatchEvent(event));

    expect(result.current).toBe('/');
    expect(start).not.toHaveBeenCalled();
  });
});
