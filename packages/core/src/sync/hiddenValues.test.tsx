/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { PREFERENCE_READ_TIMEOUT_MS } from '../constants';
import { formatCents, HIDDEN_CENTS } from '../lib/money';
import { configureCore, coreConfig, createMemoryLocalStore } from '../runtime';
import {
  loadHiddenValues,
  toggleHiddenValues,
  useHiddenValues,
  useHiddenValuesSettled,
  useMoney,
} from './hiddenValues';

const config = coreConfig();

describe('hidden values', () => {
  beforeEach(async () => {
    configureCore({ ...config, preferences: createMemoryLocalStore() });
    await act(loadHiddenValues);
  });
  afterAll(() => configureCore(config));

  it('shows the values until the person hides them', () => {
    const { result } = renderHook(() => useMoney());
    expect(result.current(-12345)).toBe(formatCents(-12345));

    act(toggleHiddenValues);

    expect(result.current(-12345)).toBe(HIDDEN_CENTS);
    expect(HIDDEN_CENTS).not.toMatch(/[0-9-]/);
  });

  it('lets an amount out of sight follow the choice after the ones in sight', () => {
    const late = renderHook(() => useMoney(true));
    const seen = renderHook(() => useMoney());

    act(toggleHiddenValues);
    expect(seen.result.current(100)).toBe(HIDDEN_CENTS);
    expect(late.result.current(100)).toBe(HIDDEN_CENTS);

    act(toggleHiddenValues);
    expect(late.result.current(100)).toBe(formatCents(100));
  });

  it('keeps the amounts hidden on a screen that goes out of sight', () => {
    const drawn: string[] = [];
    const screen = renderHook(
      ({ late }: { late: boolean }) => {
        const text = useMoney(late)(100);
        drawn.push(text);
        return text;
      },
      { initialProps: { late: false } },
    );

    act(toggleHiddenValues);
    drawn.length = 0;
    screen.rerender({ late: true });

    expect(drawn.length).toBeGreaterThan(0);
    expect(new Set(drawn)).toEqual(new Set([HIDDEN_CENTS]));
  });

  it('remembers the choice on this device, both ways', async () => {
    const { result } = renderHook(() => useHiddenValues());
    act(toggleHiddenValues);
    await act(loadHiddenValues);
    expect(result.current).toBe(true);

    act(toggleHiddenValues);
    await act(loadHiddenValues);
    expect(result.current).toBe(false);
  });

  it('says when the choice has been read, even if reading failed', async () => {
    configureCore({
      ...config,
      preferences: {
        ...createMemoryLocalStore(),
        read: () => Promise.reject(new Error('locked')),
      },
    });

    await act(loadHiddenValues);

    expect(renderHook(() => useHiddenValuesSettled()).result.current).toBe(
      true,
    );
  });

  it('stops waiting for a choice that never comes', async () => {
    jest.useFakeTimers();
    configureCore({
      ...config,
      preferences: {
        ...createMemoryLocalStore(),
        read: () => new Promise<string | null>(() => undefined),
      },
    });

    const loading = loadHiddenValues();
    jest.advanceTimersByTime(PREFERENCE_READ_TIMEOUT_MS);
    await act(() => loading);
    jest.useRealTimers();

    expect(renderHook(() => useHiddenValuesSettled()).result.current).toBe(
      true,
    );
    expect(renderHook(() => useHiddenValues()).result.current).toBe(true);
  });

  it('hides the values when the choice cannot be read', async () => {
    configureCore({
      ...config,
      preferences: {
        ...createMemoryLocalStore(),
        read: () => Promise.reject(new Error('locked')),
      },
    });

    await act(loadHiddenValues);

    expect(renderHook(() => useHiddenValues()).result.current).toBe(true);
  });
});
