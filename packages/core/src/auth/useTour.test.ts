/** @jest-environment jsdom */
import { act, renderHook, waitFor } from '@testing-library/react';
import {
  configureCore,
  coreConfig,
  createMemoryLocalStore,
  type LocalStore,
} from '../runtime';
import { useAuth } from './AuthContext';
import { tourKey, useTour } from './useTour';

jest.mock('./AuthContext', () => ({ useAuth: jest.fn() }));

function signedInAs(id: string | null) {
  jest
    .mocked(useAuth)
    .mockReturnValue({ user: id ? { id } : null } as ReturnType<
      typeof useAuth
    >);
}

function preferences(): LocalStore {
  const store = createMemoryLocalStore();
  configureCore({ ...coreConfig(), preferences: store });
  return store;
}

describe('useTour', () => {
  it('opens by itself the first time and never again once finished', async () => {
    const store = preferences();
    signedInAs('paul');
    const first = renderHook(() => useTour());
    expect(first.result.current.open).toBe(false);
    await waitFor(() => expect(first.result.current.open).toBe(true));

    act(() => first.result.current.finish());
    expect(first.result.current.open).toBe(false);
    await waitFor(async () =>
      expect(await store.read(tourKey('paul'))).toBe('1'),
    );

    const second = renderHook(() => useTour());
    await act(async () => {});
    expect(second.result.current.open).toBe(false);
  });

  it('still opens for someone else in the same browser', async () => {
    const store = preferences();
    await store.write(tourKey('paul'), '1');
    signedInAs('chani');
    const { result } = renderHook(() => useTour());
    await waitFor(() => expect(result.current.open).toBe(true));
  });

  it('opens again when asked', async () => {
    const store = preferences();
    await store.write(tourKey('paul'), '1');
    signedInAs('paul');
    const { result } = renderHook(() => useTour());
    await act(async () => {});
    expect(result.current.open).toBe(false);

    act(() => result.current.start());
    expect(result.current.open).toBe(true);
  });

  it('opens when nothing can be read', async () => {
    const store = preferences();
    store.read = () => Promise.reject(new Error('blocked'));
    signedInAs('paul');
    const { result } = renderHook(() => useTour());
    await waitFor(() => expect(result.current.open).toBe(true));
  });

  it('stays closed with nobody signed in', async () => {
    preferences();
    signedInAs(null);
    const { result } = renderHook(() => useTour());
    await act(async () => {});
    expect(result.current.open).toBe(false);
  });
});
