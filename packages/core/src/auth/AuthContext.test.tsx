/** @jest-environment jsdom */
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { api, setAccessToken } from '../api/client';
import { configureCore, coreConfig, createMemoryLocalStore } from '../runtime';
import {
  AuthProvider,
  SignedUpWithoutSessionError,
  useAuth,
} from './AuthContext';

type Reply = { status: number; body?: unknown } | 'network';

const USER = {
  id: 'u1',
  name: 'Paul',
  email: 'paul@dunari.test',
  emailVerified: false,
  canImportSheets: false,
};
const CONFIRMED = { ...USER, emailVerified: true };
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

  describe('with a device to save on', () => {
    let base: ReturnType<typeof coreConfig>;

    beforeEach(() => {
      base = coreConfig();
      configureCore({ ...base, localStore: createMemoryLocalStore() });
    });

    afterEach(() => configureCore(base));

    async function openOnce() {
      serve(SIGNED_IN);
      const view = mount();
      await waitFor(() => expect(view.result.current.status).toBe('signedIn'));
      view.unmount();
      setAccessToken(null);
    }

    it('opens without the server once it has opened with it', async () => {
      await openOnce();
      serve({ '/auth/refresh': 'network' });
      const { result } = mount();

      await waitFor(() => expect(result.current.status).toBe('signedIn'));
      expect(result.current.user).toEqual(USER);
    });

    it('opens with the saved user before the server answers', async () => {
      await openOnce();
      let hangUp: (error: Error) => void = () => undefined;
      globalThis.fetch = jest.fn(
        () =>
          new Promise<never>((_resolve, reject) => {
            hangUp = reject;
          }),
      ) as unknown as typeof fetch;
      const { result } = mount();

      await waitFor(() => expect(result.current.status).toBe('signedIn'));
      expect(result.current.user).toEqual(USER);

      await act(async () => hangUp(new TypeError('network')));
      expect(result.current.status).toBe('signedIn');
    });

    it('takes the name the server has now', async () => {
      await openOnce();
      const renamed = { ...USER, name: 'Muad' };
      serve({ ...SIGNED_IN, '/auth/me': { status: 200, body: renamed } });
      const { result } = mount();

      await waitFor(() => expect(result.current.user).toEqual(renamed));
    });

    it('opens without the server right after signing in', async () => {
      serve({ '/auth/refresh': REFUSED });
      const first = mount();
      await waitFor(() =>
        expect(first.result.current.status).toBe('signedOut'),
      );
      serve({
        '/auth/login': { status: 200, body: { ...TOKENS, user: USER } },
      });
      await act(() => first.result.current.signIn(USER.email, 'dunas2026'));
      first.unmount();
      setAccessToken(null);

      serve({ '/auth/refresh': 'network' });
      const { result } = mount();
      await waitFor(() => expect(result.current.status).toBe('signedIn'));
    });

    it('does not open offline after the server refused the session', async () => {
      await openOnce();
      serve({ '/auth/refresh': REFUSED });
      const refused = mount();
      await waitFor(() =>
        expect(refused.result.current.status).toBe('signedOut'),
      );
      refused.unmount();

      serve({ '/auth/refresh': 'network' });
      const { result } = mount();
      await waitFor(() => expect(result.current.status).toBe('unreachable'));
    });

    it('does not open offline after signing out', async () => {
      serve(SIGNED_IN);
      const first = mount();
      await waitFor(() => expect(first.result.current.status).toBe('signedIn'));
      serve({ '/auth/logout': { status: 204 } });
      await act(() => first.result.current.signOut());
      first.unmount();
      await coreConfig().tokenStorage.set('refresh-1');

      serve({ '/auth/refresh': 'network' });
      const { result } = mount();
      await waitFor(() => expect(result.current.status).toBe('unreachable'));
    });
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

  it('wipes what the device kept when signing out', async () => {
    const base = coreConfig();
    const localStore = createMemoryLocalStore();
    await localStore.write('space.one', 'x');
    configureCore({ ...base, localStore });
    serve(SIGNED_IN);
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('signedIn'));

    serve({ '/auth/logout': { status: 204 } });
    await act(() => result.current.signOut());
    expect(await localStore.read('space.one')).toBeNull();
    configureCore(base);
  });

  describe('deleting the account', () => {
    const WRONG = { status: 403, body: { message: 'Senha incorreta.' } };

    async function openWithLedger() {
      const base = coreConfig();
      const localStore = createMemoryLocalStore();
      configureCore({ ...base, localStore });
      serve(SIGNED_IN);
      const view = mount();
      await waitFor(() => expect(view.result.current.status).toBe('signedIn'));
      await localStore.write('space.one', 'x');
      return { ...view, localStore, restore: () => configureCore(base) };
    }

    it('leaves nothing on the device', async () => {
      const { result, localStore, restore } = await openWithLedger();
      const fetchMock = serve({ '/auth/me': { status: 204 } });

      await act(() => result.current.deleteAccount('dunas2026'));

      expect(fetchMock.mock.calls[0][1]).toMatchObject({
        method: 'DELETE',
        body: JSON.stringify({ password: 'dunas2026' }),
      });
      expect(result.current).toMatchObject({ status: 'signedOut', user: null });
      expect(await localStore.read('space.one')).toBeNull();
      expect(await coreConfig().tokenStorage.get()).toBeNull();
      restore();
    });

    it('keeps the session and the data when the password is wrong', async () => {
      const { result, localStore, restore } = await openWithLedger();
      serve({ '/auth/me': WRONG });

      await act(() =>
        expect(result.current.deleteAccount('errada')).rejects.toMatchObject({
          message: 'Senha incorreta.',
        }),
      );

      expect(result.current.status).toBe('signedIn');
      expect(await localStore.read('space.one')).toBe('x');
      restore();
    });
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

  it('refreshes the user after the e-mail is confirmed', async () => {
    serve(SIGNED_IN);
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('signedIn'));
    expect(result.current.user?.emailVerified).toBe(false);

    serve({ '/auth/me': { status: 200, body: CONFIRMED } });
    await act(() => result.current.refreshUser());

    expect(result.current).toMatchObject({
      status: 'signedIn',
      user: CONFIRMED,
    });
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
