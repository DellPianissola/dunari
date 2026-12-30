import type { PaymentWindow } from '@dunari/core/api/useSubscription';
import {
  isCheckoutReturn,
  withoutCheckoutReturn,
} from '@dunari/core/lib/plans';

// Only a tab opened by script closes; in any other this does nothing.
export function closeReturnedPaymentTab(
  view: Pick<Window, 'location' | 'close'> = window,
): void {
  if (isCheckoutReturn(view.location.search)) view.close();
}

export function openPaymentTab(): PaymentWindow {
  const tab = window.open('', '_blank');
  return {
    go: (url) => {
      if (!tab) return window.location.assign(url);
      tab.opener = null;
      tab.location.replace(url);
    },
    abandon: () => tab?.close(),
  };
}

export function forgetCheckoutReturn(): void {
  const { pathname, search, hash } = window.location;
  const rest = withoutCheckoutReturn(search);
  if (rest === search) return;
  window.history.replaceState(window.history.state, '', pathname + rest + hash);
}
