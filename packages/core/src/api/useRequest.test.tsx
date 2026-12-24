/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { ApiError } from './client';
import { useRequest } from './useRequest';

describe('useRequest', () => {
  it('hands the result over and is busy only while it runs', async () => {
    const { result } = renderHook(() => useRequest());
    let answer: (value: string) => void = () => {};
    const done = jest.fn();
    let running: Promise<boolean> | undefined;

    act(() => {
      running = result.current.run(
        () => new Promise<string>((resolve) => (answer = resolve)),
        done,
      );
    });
    expect(result.current.busy).toBe(true);

    await act(async () => {
      answer('ok');
      expect(await running).toBe(true);
    });
    expect(done).toHaveBeenCalledWith('ok');
    expect(result.current).toMatchObject({ busy: false, error: null });
  });

  it('keeps the message of a failure until the next try', async () => {
    const { result } = renderHook(() => useRequest(true));
    expect(result.current.busy).toBe(true);

    await act(async () => {
      expect(
        await result.current.run(() =>
          Promise.reject(new ApiError(409, 'Espaço cheio.')),
        ),
      ).toBe(false);
    });
    expect(result.current).toMatchObject({
      busy: false,
      error: 'Espaço cheio.',
    });

    await act(async () => {
      await result.current.run(() => Promise.resolve());
    });
    expect(result.current.error).toBeNull();
  });
});
