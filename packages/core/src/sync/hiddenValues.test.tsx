/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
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

  it('shows the values when the choice cannot be read', async () => {
    act(toggleHiddenValues);
    configureCore({
      ...config,
      preferences: {
        ...createMemoryLocalStore(),
        read: () => Promise.reject(new Error('locked')),
      },
    });

    await act(loadHiddenValues);

    expect(renderHook(() => useHiddenValues()).result.current).toBe(false);
  });
});
