import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  closeReturnedPaymentTab,
  forgetCheckoutReturn,
  openPaymentTab,
} from './paymentTab';

function viewAt(search: string) {
  return { location: { search } as Location, close: vi.fn() };
}

describe('closeReturnedPaymentTab', () => {
  it('closes the tab that came back from the checkout, paid or not', () => {
    const paid = viewAt('?assinatura=paga');
    const left = viewAt('?assinatura=aberta');

    closeReturnedPaymentTab(paid);
    closeReturnedPaymentTab(left);

    expect(paid.close).toHaveBeenCalled();
    expect(left.close).toHaveBeenCalled();
  });

  it('leaves any other tab alone', () => {
    const view = viewAt('');

    closeReturnedPaymentTab(view);

    expect(view.close).not.toHaveBeenCalled();
  });
});

describe('openPaymentTab', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends the tab it opened to the checkout, cut from this page', () => {
    const tab = {
      opener: window,
      location: { replace: vi.fn() },
      close: vi.fn(),
    };
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);

    openPaymentTab().go('https://pay.test/chk_1');

    expect(tab.opener).toBeNull();
    expect(tab.location.replace).toHaveBeenCalledWith('https://pay.test/chk_1');
  });

  it('closes the tab when there is no checkout to show', () => {
    const tab = { close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);

    openPaymentTab().abandon();

    expect(tab.close).toHaveBeenCalled();
  });
});

describe('forgetCheckoutReturn', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('takes the mark of the checkout out of the address and keeps the rest', () => {
    window.history.replaceState(null, '', '/ano?a=1&assinatura=aberta#topo');

    forgetCheckoutReturn();

    const { pathname, search, hash } = window.location;
    expect(pathname + search + hash).toBe('/ano?a=1#topo');
  });
});
