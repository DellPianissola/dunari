import * as Network from 'expo-network';

const isOnline = (state: Network.NetworkState): boolean =>
  state.isConnected === true && state.isInternetReachable !== false;

export function onReconnect(listener: () => void): () => void {
  let online: boolean | null = null;
  void Network.getNetworkStateAsync()
    .then((state) => {
      online ??= isOnline(state);
    })
    .catch(() => undefined);
  const subscription = Network.addNetworkStateListener((state) => {
    const next = isOnline(state);
    if (next && online === false) listener();
    online = next;
  });
  return () => subscription.remove();
}
