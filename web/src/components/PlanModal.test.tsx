import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SubscriptionView } from '@dunari/core/api/subscription';
import { ApiError } from '@dunari/core/api/client';
import { renderUi } from '../../testing/render';
import { PlanModal } from './PlanModal';

const api = vi.hoisted(() => ({
  getMySubscription: vi.fn(),
  startCheckout: vi.fn(),
  cancelMySubscription: vi.fn(),
}));
const tab = vi.hoisted(() => ({ go: vi.fn(), abandon: vi.fn() }));

vi.mock('@dunari/core/api/subscription', () => api);
vi.mock('../paymentTab', async (original) => ({
  ...(await original<typeof import('../paymentTab')>()),
  openPaymentTab: () => tab,
}));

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
const WAIT = { timeout: 3000 };

function open(subscription: SubscriptionView = FREE, path = '/') {
  window.history.replaceState(null, '', path);
  api.getMySubscription.mockResolvedValue(subscription);
  const onPaid = vi.fn();
  renderUi(<PlanModal opened onPaid={onPaid} onClose={vi.fn()} />);
  return onPaid;
}

const dialog = () => within(screen.getByRole('dialog'));

describe('PlanModal', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('offers the monthly and the yearly plan to a free account, each with its price', async () => {
    open();

    expect(
      await dialog().findByText('Assine e fale com o Khazin'),
    ).toBeVisible();
    const [monthly, yearly] = dialog().getAllByRole('listitem').slice(-2);
    expect(monthly).toHaveTextContent(/Mensal.*R\$\s5,90.*por mês/);
    expect(yearly).toHaveTextContent(
      /Economize 29%.*Anual.*R\$\s70,80.*R\$\s49,90.*por ano.*R\$\s4,16 por mês/,
    );
    expect(
      dialog().queryByRole('button', { name: 'Cancelar assinatura' }),
    ).toBe(null);
  });

  it('greets an account let in by hand, with nothing to subscribe', async () => {
    open({ ...FREE, courtesy: true });

    expect(await dialog().findByText('Passe livre')).toBeVisible();
    expect(dialog().getByText(/por conta da casa/)).toBeVisible();
    expect(dialog().queryByRole('button', { name: /Assinar/ })).toBe(null);
  });

  it('says where the payment happens before opening it, and lets the person go back', async () => {
    open();

    fireEvent.click(
      await dialog().findByRole('button', { name: 'Assinar: Anual' }),
    );

    expect(await dialog().findByText(/página segura do Asaas/)).toBeVisible();
    expect(api.startCheckout).not.toHaveBeenCalled();
    fireEvent.click(dialog().getByRole('button', { name: 'Voltar' }));
    expect(
      await dialog().findByRole('button', { name: 'Assinar: Mensal' }, WAIT),
    ).toBeVisible();
  });

  it('opens the checkout of the chosen plan in the other tab and waits for the payment', async () => {
    api.startCheckout.mockResolvedValue({ url: 'https://pay.test/chk_1' });
    open();

    fireEvent.click(
      await dialog().findByRole('button', { name: 'Assinar: Anual' }),
    );
    fireEvent.click(
      await dialog().findByRole('button', { name: 'Ir para o pagamento' }),
    );

    await waitFor(() =>
      expect(tab.go).toHaveBeenCalledWith('https://pay.test/chk_1'),
    );
    expect(api.startCheckout).toHaveBeenCalledWith('YEARLY');
    expect(
      await dialog().findByText(
        'Aguardando o pagamento na outra aba.',
        {},
        WAIT,
      ),
    ).toBeVisible();
    expect(dialog().queryByRole('button', { name: 'Assinar: Anual' })).toBe(
      null,
    );
  });

  it('closes the tab and shows why when the checkout is refused', async () => {
    api.startCheckout.mockRejectedValue(
      new ApiError(409, 'A assinatura pelo Dunari ainda não está disponível.'),
    );
    open();

    fireEvent.click(
      await dialog().findByRole('button', { name: 'Assinar: Mensal' }),
    );
    fireEvent.click(
      await dialog().findByRole('button', { name: 'Ir para o pagamento' }),
    );

    expect(await dialog().findByRole('alert', {}, WAIT)).toHaveTextContent(
      'ainda não está disponível',
    );
    expect(tab.abandon).toHaveBeenCalled();
  });

  it('says a payment was received to who comes back from the checkout, and clears the address', async () => {
    const onPaid = open(FREE, '/?assinatura=paga');

    expect(
      await dialog().findByText(
        'Pagamento recebido. Seu plano muda em instantes.',
      ),
    ).toBeVisible();

    api.getMySubscription.mockResolvedValue(PAID);
    expect(
      await dialog().findByText(
        'Renova todo ano no cartão',
        {},
        {
          timeout: 5000,
        },
      ),
    ).toBeVisible();
    expect(onPaid).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(window.location.search).toBe(''));
  });

  it('cancels a renewing plan only after the person confirms', async () => {
    api.cancelMySubscription.mockResolvedValue({
      plan: 'YEARLY',
      endsAt: '2027-12-02T12:00:00.000Z',
      renews: false,
      courtesy: false,
    });
    open(PAID);

    fireEvent.click(
      await dialog().findByRole('button', { name: 'Cancelar assinatura' }),
    );
    expect(
      await dialog().findByText(/até o fim do período já pago/),
    ).toBeVisible();
    expect(api.cancelMySubscription).not.toHaveBeenCalled();

    fireEvent.click(
      dialog().getByRole('button', { name: 'Cancelar assinatura' }),
    );

    expect(
      await dialog().findByText('Vale até 02/12/2027', {}, WAIT),
    ).toBeVisible();
  });

  it('says why when the subscription cannot be read, and reads it again', async () => {
    api.getMySubscription.mockRejectedValueOnce(
      new ApiError(0, 'Sem conexão com o servidor.'),
    );
    api.getMySubscription.mockResolvedValue(FREE);
    renderUi(<PlanModal opened onPaid={vi.fn()} onClose={vi.fn()} />);

    expect(await dialog().findByRole('alert')).toHaveTextContent(
      'Sem conexão com o servidor.',
    );
    fireEvent.click(dialog().getByRole('button', { name: 'Tentar de novo' }));

    expect(
      await dialog().findByText('Assine e fale com o Khazin'),
    ).toBeVisible();
  });

  it('clears the mark of the checkout from the address as soon as it opens', async () => {
    open(FREE, '/?assinatura=paga');

    await dialog().findByText('Assine e fale com o Khazin');

    expect(window.location.search).toBe('');
  });

  it('tells a subscriber who came for the Khazin that it is out, not to pay again', async () => {
    window.history.replaceState(null, '', '/');
    api.getMySubscription.mockResolvedValue(PAID);
    renderUi(<PlanModal opened guideOff onPaid={vi.fn()} onClose={vi.fn()} />);

    expect(
      await dialog().findByText(
        'O Khazin está fora do ar agora. Sua assinatura segue valendo.',
      ),
    ).toBeVisible();
  });
});
