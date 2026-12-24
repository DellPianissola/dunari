import * as Network from 'expo-network';
import { onReconnect } from './connectivity';

const remove = jest.fn();
const listen = jest.mocked(Network.addNetworkStateListener);

const emit = (state: Network.NetworkState) => listen.mock.calls[0][0](state);

beforeEach(() => {
  jest.clearAllMocks();
  listen.mockReturnValue({ remove });
});

describe('onReconnect', () => {
  it('fires only when the connection comes back', () => {
    const listener = jest.fn();
    onReconnect(listener);

    emit({ isConnected: true, isInternetReachable: true });
    expect(listener).not.toHaveBeenCalled();

    emit({ isConnected: false, isInternetReachable: false });
    emit({ isConnected: true, isInternetReachable: false });
    expect(listener).not.toHaveBeenCalled();

    emit({ isConnected: true, isInternetReachable: true });
    emit({ isConnected: true, isInternetReachable: true });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('fires when the app started without a connection', async () => {
    jest
      .mocked(Network.getNetworkStateAsync)
      .mockResolvedValueOnce({ isConnected: false });
    const listener = jest.fn();
    onReconnect(listener);
    await Promise.resolve();
    await Promise.resolve();

    emit({ isConnected: true });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('stops listening on unsubscribe', () => {
    onReconnect(jest.fn())();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
