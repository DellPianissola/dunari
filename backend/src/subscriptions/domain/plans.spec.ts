import shared from '../../../../shared/plans.json';
import {
  CHECKOUT_RETURN_PATHS,
  checkoutReturnUrls,
  includesGuide,
  PLAN_CYCLE_MONTHS,
  PLAN_PRICE_CENTS,
  planInForce,
  PLANS,
} from './plans';

const NOW = new Date('2026-12-10T12:00:00.000Z');

describe('plans', () => {
  it('keeps the plans, prices and cycles of shared/plans.json', () => {
    expect([...PLANS]).toEqual(shared.plans);
    expect(PLAN_PRICE_CENTS).toEqual(shared.priceCents);
    expect(PLAN_CYCLE_MONTHS).toEqual(shared.cycleMonths);
    expect(CHECKOUT_RETURN_PATHS).toEqual(shared.checkoutReturnPaths);
  });

  it('sells every plan that has a cycle, and only those', () => {
    for (const plan of PLANS) {
      expect(PLAN_PRICE_CENTS[plan] === null).toBe(
        PLAN_CYCLE_MONTHS[plan] === null,
      );
    }
  });

  it('builds the return addresses on the web origin', () => {
    expect(checkoutReturnUrls('https://dunari.test/')).toEqual({
      paid: 'https://dunari.test/?assinatura=paga',
      left: 'https://dunari.test/?assinatura=aberta',
    });
  });
});

describe('planInForce', () => {
  it('is free for who never subscribed', () => {
    expect(planInForce(null, NOW)).toBe('FREE');
  });

  it('is the plan while it has no end or the end is ahead', () => {
    expect(planInForce({ plan: 'YEARLY', endsAt: null }, NOW)).toBe('YEARLY');
    expect(
      planInForce(
        { plan: 'MONTHLY', endsAt: new Date('2027-01-02T00:00:00.000Z') },
        NOW,
      ),
    ).toBe('MONTHLY');
  });

  it('falls to free at the end', () => {
    expect(planInForce({ plan: 'MONTHLY', endsAt: NOW }, NOW)).toBe('FREE');
  });
});

describe('includesGuide', () => {
  it('comes with every paid plan', () => {
    expect(PLANS.filter(includesGuide)).toEqual(['MONTHLY', 'YEARLY']);
  });
});
