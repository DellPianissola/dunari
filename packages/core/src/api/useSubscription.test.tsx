/** @jest-environment jsdom */
import { act, renderHook, waitFor } from '@testing-library/react';
import { PAYMENT_WAIT } from '../lib/plans';
import { configureCore, coreConfig } from '../runtime';
import { ApiError } from './client';
import {
  cancelMySubscription,
  getMySubscription,
  startCheckout,
  type SubscriptionView,
} from './subscription';
import { useSubscription } from './useSubscription';

jest.mock('./subscription');

const FREE: SubscriptionView = {
  plan: 'FREE',
  endsAt: null,
  renews: false,
  courtesy: false,
};
const PAID: SubscriptionView = {
  plan: 'YEARLY',
  endsAt: null,
  renews: true,
  courtesy: false,
};

const read = jest.mocked(getMySubscription);
const checkout = jest.mocked(startCheckout);
const cancelling = jest.mocked(cancelMySubscription);

function paymentWindow() {
  return { go: jest.fn(), abandon: jest.fn() };
}

describe('useSubscription', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    read.mockReset().mockResolvedValue(FREE);
    checkout.mockReset().mockResolvedValue({ url: 'https://pay.test/chk_1' });
    cancelling.mockReset();
  });
  afterEach(() => jest.useRealTimers());

  it('reads the subscription of the account', async () => {
    const { result } = renderHook(() => useSubscription());

    await waitFor(() => expect(result.current.subscription).toEqual(FREE));
    expect(result.current.waiting).toBe(false);
  });

  it('sends the open window to the checkout, then asks again until the plan renews', async () => {
    const target = paymentWindow();
    const onPaid = jest.fn();
    const { result } = renderHook(() =>
      useSubscription({ openPayment: () => target, onPaid }),
    );
    await waitFor(() => expect(result.current.subscription).toEqual(FREE));

    await act(async () => {
      result.current.subscribe('YEARLY');
      await Promise.resolve();
    });

    expect(checkout).toHaveBeenCalledWith('YEARLY');
    await waitFor(() => expect(result.current.waiting).toBe(true));
    expect(target.go).toHaveBeenCalledWith('https://pay.test/chk_1');

    read.mockResolvedValue(PAID);
    await act(() => jest.advanceTimersByTimeAsync(PAYMENT_WAIT.everyMs));

    expect(result.current.subscription).toEqual(PAID);
    expect(result.current.waiting).toBe(false);
    expect(onPaid).toHaveBeenCalledTimes(1);
  });

  it('closes the window and keeps the reason when the checkout is refused', async () => {
    const target = paymentWindow();
    checkout.mockRejectedValue(new ApiError(409, 'Ainda não disponível.'));
    const { result } = renderHook(() =>
      useSubscription({ openPayment: () => target }),
    );

    await act(async () => {
      result.current.subscribe('MONTHLY');
      await Promise.resolve();
    });

    await waitFor(() => expect(target.abandon).toHaveBeenCalled());
    expect(target.go).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({
      error: 'Ainda não disponível.',
      waiting: false,
    });
  });

  it('stops asking after a while with no payment', async () => {
    const { result } = renderHook(() =>
      useSubscription({ awaitingPayment: true }),
    );
    await waitFor(() => expect(result.current.subscription).toEqual(FREE));
    expect(result.current.waiting).toBe(true);

    await act(() => jest.advanceTimersByTimeAsync(PAYMENT_WAIT.forMs));

    expect(result.current.waiting).toBe(false);
  });

  it('shows the subscription the cancel answers', async () => {
    const ending = { ...PAID, renews: false, endsAt: '2027-12-02T00:00:00Z' };
    read.mockResolvedValue(PAID);
    cancelling.mockResolvedValue(ending);
    const { result } = renderHook(() => useSubscription());
    await waitFor(() => expect(result.current.subscription).toEqual(PAID));

    await act(async () => {
      result.current.cancel();
      await Promise.resolve();
    });

    await waitFor(() => expect(result.current.subscription).toEqual(ending));
  });

  it('says why when the subscription cannot be read, and reads it again when asked', async () => {
    read.mockRejectedValueOnce(new ApiError(0, 'Sem conexão.'));
    const { result } = renderHook(() => useSubscription());
    await waitFor(() => expect(result.current.error).toBe('Sem conexão.'));
    expect(result.current.subscription).toBeNull();

    act(() => result.current.reload());

    await waitFor(() => expect(result.current.subscription).toEqual(FREE));
    expect(result.current.error).toBeNull();
  });

  it('reads the subscription again when the app comes back to the front', async () => {
    let wake = () => {};
    const config = coreConfig();
    configureCore({
      ...config,
      onForeground: (listener) => {
        wake = listener;
        return () => {};
      },
    });
    const { result } = renderHook(() => useSubscription());
    await waitFor(() => expect(result.current.subscription).toEqual(FREE));

    read.mockResolvedValue(PAID);
    act(() => wake());

    await waitFor(() => expect(result.current.subscription).toEqual(PAID));
    configureCore(config);
  });
});
