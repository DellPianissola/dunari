import shared from '../../../../shared/plans.json';
import type { SubscriptionView } from '../api/subscription';
import {
  CHECKOUT_RETURN_PATHS,
  isCheckoutReturn,
  paidCheckoutReturn,
  PLAN_CYCLE_MONTHS,
  PLAN_PRICE_CENTS,
  monthlyShare,
  planPrice,
  PLANS,
  planStatus,
  withoutCheckoutReturn,
  yearlySaving,
} from './plans';

const FREE: SubscriptionView = {
  plan: 'FREE',
  endsAt: null,
  renews: false,
  courtesy: false,
};

describe('plans', () => {
  it('keeps the plans, prices and return paths of shared/plans.json', () => {
    expect([...PLANS]).toEqual(shared.plans);
    expect(PLAN_PRICE_CENTS).toEqual(shared.priceCents);
    expect(PLAN_CYCLE_MONTHS).toEqual(shared.cycleMonths);
    expect(CHECKOUT_RETURN_PATHS).toEqual(shared.checkoutReturnPaths);
  });

  it('writes the price with its cycle', () => {
    expect(planPrice('MONTHLY')).toBe('R$\u00a05,90 por mês');
    expect(planPrice('YEARLY')).toBe('R$\u00a049,90 por ano');
    expect(planPrice('FREE')).toBeNull();
  });

  it('says how much the year saves over twelve months', () => {
    expect(yearlySaving()).toBe('Economize 29%');
  });

  it('shows the year next to twelve monthly payments, and what it costs a month', () => {
    const [monthly, yearly] = planStatus(FREE).offers;

    expect(monthly).toMatchObject({
      amount: 'R$\u00a05,90',
      cycle: 'por mês',
      was: null,
      perMonth: null,
      saving: null,
      featured: false,
    });
    expect(yearly).toMatchObject({
      amount: 'R$\u00a049,90',
      cycle: 'por ano',
      was: 'R$\u00a070,80',
      perMonth: 'R$\u00a04,16 por mês',
      saving: 'Economize 29%',
      featured: true,
    });
  });

  it('never rounds the monthly share of a plan down', () => {
    expect(monthlyShare(4990, 12)).toBe(416);
    expect(monthlyShare(4800, 12)).toBe(400);
  });
});

describe('checkout return', () => {
  it('knows a tab that came back from the checkout, paid or not', () => {
    expect(isCheckoutReturn('?assinatura=paga')).toBe(true);
    expect(isCheckoutReturn('?assinatura=aberta')).toBe(true);
    expect(isCheckoutReturn('?mes=2026-12')).toBe(false);
    expect(paidCheckoutReturn('?assinatura=paga')).toBe(true);
    expect(paidCheckoutReturn('?assinatura=aberta')).toBe(false);
  });

  it('takes the mark out of the address and keeps the rest', () => {
    expect(withoutCheckoutReturn('?assinatura=paga')).toBe('');
    expect(withoutCheckoutReturn('?a=1&assinatura=paga')).toBe('?a=1');
  });
});

describe('planStatus', () => {
  it('offers both plans to who is on the free one', () => {
    const { planName, status, offers } = planStatus(FREE);

    expect(planName).toBe('Gratuito');
    expect(status).toBeNull();
    expect(offers.map(({ plan, saving }) => [plan, saving !== null])).toEqual([
      ['MONTHLY', false],
      ['YEARLY', true],
    ]);
  });

  it('greets who was let in by hand, and sells them nothing', () => {
    expect(planStatus({ ...FREE, courtesy: true })).toEqual({
      planName: 'Passe livre',
      status: 'O Khazin é por conta da casa. Você não precisa assinar.',
      renews: false,
      paying: true,
      offers: [],
    });
  });

  it('says how a paid plan renews, and offers nothing', () => {
    expect(
      planStatus({
        plan: 'YEARLY',
        endsAt: null,
        renews: true,
        courtesy: false,
      }),
    ).toMatchObject({
      planName: 'Anual',
      status: 'Renova todo ano no cartão',
      renews: true,
      offers: [],
    });
    expect(
      planStatus({
        plan: 'MONTHLY',
        endsAt: null,
        renews: true,
        courtesy: false,
      }).status,
    ).toBe('Renova todo mês no cartão');
  });

  it('says until when a cancelled plan is valid, and offers to subscribe again', () => {
    const status = planStatus({
      plan: 'MONTHLY',
      endsAt: '2027-01-02T12:00:00.000Z',
      renews: false,
      courtesy: false,
    });

    expect(status.status).toBe('Vale até 02/01/2027');
    expect(status.offers).toHaveLength(2);
  });

  it('offers nothing on a plan granted with no end', () => {
    expect(
      planStatus({
        plan: 'MONTHLY',
        endsAt: null,
        renews: false,
        courtesy: false,
      }).offers,
    ).toEqual([]);
  });
});
