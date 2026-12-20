/** @jest-environment jsdom */
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { api, setAccessToken } from '../api/client';
import { coreConfig } from '../runtime';
import {
  AuthProvider,
  SignedUpWithoutSessionError,
  useAuth,
} from './AuthContext';

type Reply = { status: number; body?: unknown } | 'network';

const USER = { id: 'u1', name: 'Paul', email: 'paul@dunari.test' };
const TOKENS = { accessToken: 'access', refreshToken: 'refresh-2' };
const REFUSED: Reply = { status: 401, body: { message: 'Sessão encerrada.' } };

function serve(routes: Record<string, Reply>): jest.Mock {
  const mock = jest.fn(async (url: string) => {
    const path = url.replace(coreConfig().apiUrl, '');
    const reply = routes[path] ?? { status: 404 };
    if (reply === 'network') throw new TypeError('network');
    return {
      ok: reply.status < 400,
      status: reply.status,
      text: async () =>
        reply.body === undefined ? '' : JSON.stringify(reply.body),
    };
  });
  globalThis.fetch = mock as unknown as typeof fetch;
  return mock;
}

const callsTo = (mock: jest.Mock, path: string): number =>
  mock.mock.calls.filter(([url]) => (url as string).endsWith(path)).length;

function mount() {
  const onSessionEnd = jest.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider onSessionEnd={onSessionEnd}>{children}</AuthProvider>
  );
  return { onSessionEnd, ...renderHook(() => useAuth(), { wrapper }) };
}

const SIGNED_IN = {
  '/auth/refresh': { status: 200, body: TOKENS },
  '/auth/me': { status: 200, body: USER },
};

describe('AuthProvider', () => {
  beforeEach(async () => {
    setAccessToken(null);
    await coreConfig().tokenStorage.set('refresh-1');
  });

  it('opens the session it finds', async () => {
    serve(SIGNED_IN);
    const { result } = mount();

    expect(result.current).toMatchObject({ status: 'loading', user: null });
    await waitFor(() => expect(result.current.status).toBe('signedIn'));
    expect(result.current.user).toEqual(USER);
  });

  it('ends once when the session it finds is refused', async () => {
    const fetchMock = serve({ '/auth/refresh': REFUSED });
    const { result, onSessionEnd } = mount();

    await waitFor(() => expect(result.current.status).toBe('signedOut'));
    expect(result.current.user).toBeNull();
    expect(onSessionEnd).toHaveBeenCalledTimes(1);
    expect(callsTo(fetchMock, '/auth/refresh')).toBe(1);
    expect(callsTo(fetchMock, '/auth/me')).toBe(0);
  });

  it('says the server is unreachable and tries again on demand', async () => {
    serve({ '/auth/refresh': 'network' });
    const { result, onSessionEnd } = mount();

    await waitFor(() => expect(result.current.status).toBe('unreachable'));
    expect(onSessionEnd).not.toHaveBeenCalled();
    expect(await coreConfig().tokenStorage.get()).toBe('refresh-1');

    serve(SIGNED_IN);
    act(() => result.current.retry());
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('signedIn'));
  });

  it('signs in and out', async () => {
    serve({ '/auth/refresh': REFUSED });
    const { result, onSessionEnd } = mount();
    await waitFor(() => expect(result.current.status).toBe('signedOut'));
    onSessionEnd.mockClear();

    const fetchMock = serve({
      '/auth/login': { status: 200, body: { ...TOKENS, user: USER } },
      '/auth/logout': { status: 204 },
    });
    await act(() => result.current.signIn(USER.email, 'dunas2026'));
    expect(result.current).toMatchObject({ status: 'signedIn', user: USER });

    await act(() => result.current.signOut());
    expect(result.current).toMatchObject({ status: 'signedOut', user: null });
    expect(callsTo(fetchMock, '/auth/logout')).toBe(1);
    expect(onSessionEnd).toHaveBeenCalledTimes(1);
    expect(await coreConfig().tokenStorage.get()).toBeNull();
  });

  it('signs out here even when the server cannot be told', async () => {
    serve(SIGNED_IN);
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('signedIn'));

    serve({ '/auth/logout': 'network' });
    await act(() => result.current.signOut());
    expect(result.current.status).toBe('signedOut');
  });

  it('signs up and enters in one step', async () => {
    serve({ '/auth/refresh': REFUSED });
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('signedOut'));

    serve({
      '/auth/register': { status: 201, body: USER },
      '/auth/login': { status: 200, body: { ...TOKENS, user: USER } },
    });
    await act(() =>
      result.current.signUp({
        name: USER.name,
        email: USER.email,
        password: 'dunas2026',
      }),
    );
    expect(result.current).toMatchObject({ status: 'signedIn', user: USER });
  });

  it('tells apart an account created without a session', async () => {
    serve({ '/auth/refresh': REFUSED });
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('signedOut'));
    const input = { name: USER.name, email: USER.email, password: 'dunas2026' };

    serve({
      '/auth/register': { status: 201, body: USER },
      '/auth/login': 'network',
    });
    await expect(result.current.signUp(input)).rejects.toBeInstanceOf(
      SignedUpWithoutSessionError,
    );

    serve({
      '/auth/register': { status: 409, body: { message: 'Já existe.' } },
    });
    await expect(result.current.signUp(input)).rejects.toMatchObject({
      status: 409,
      message: 'Já existe.',
    });
    expect(result.current.status).toBe('signedOut');
  });

  it('leaves when a later request loses the session', async () => {
    serve(SIGNED_IN);
    const { result, onSessionEnd } = mount();
    await waitFor(() => expect(result.current.status).toBe('signedIn'));

    serve({ '/spaces': REFUSED, '/auth/refresh': REFUSED });
    await act(async () => {
      await api('/spaces').catch(() => undefined);
    });
    expect(result.current).toMatchObject({ status: 'signedOut', user: null });
    expect(onSessionEnd).toHaveBeenCalledTimes(1);
  });

  it('stops listening after it unmounts', async () => {
    serve(SIGNED_IN);
    const { result, onSessionEnd, unmount } = mount();
    await waitFor(() => expect(result.current.status).toBe('signedIn'));
    unmount();

    serve({ '/spaces': REFUSED, '/auth/refresh': REFUSED });
    await api('/spaces').catch(() => undefined);
    expect(onSessionEnd).not.toHaveBeenCalled();
  });

  it('refuses to be read outside the provider', () => {
    const silenced = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useAuth())).toThrow(/AuthProvider/);
    silenced.mockRestore();
  });
});
