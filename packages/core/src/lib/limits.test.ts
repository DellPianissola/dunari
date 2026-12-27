import goals from '../../../../shared/goals.json';
import inviteCode from '../../../../shared/invite-code.json';
import limits from '../../../../shared/ledger.json';
import members from '../../../../shared/members.json';
import months from '../../../../shared/months.json';
import methods from '../../../../shared/payment-methods.json';
import offline from '../../../../shared/offline.json';
import {
  BULK_LIMITS,
  GOAL_LIMITS,
  INVITE_CODE,
  LEDGER_LIMITS,
  MEMBER_LIMITS,
  OFFLINE_LIMITS,
  PAYMENT_METHOD_LIMITS,
} from './limits';
import { YEAR_RANGE } from './month';

describe('ledger limits', () => {
  it('mirror the shared limits', () => {
    expect(LEDGER_LIMITS).toEqual(limits);
  });
});

describe('goal limits', () => {
  it('mirror the shared limits', () => {
    expect(GOAL_LIMITS).toEqual(goals);
  });
});

describe('member limits', () => {
  it('mirror the shared limits', () => {
    expect(MEMBER_LIMITS).toEqual(members);
    const { cases: _cases, ...code } = inviteCode;
    expect(INVITE_CODE).toEqual(code);
  });
});

describe('payment method limits', () => {
  it('mirror the shared limits', () => {
    const { nameMaxLength, closingDay } = methods;
    expect(PAYMENT_METHOD_LIMITS).toEqual({ nameMaxLength, closingDay });
  });
});

describe('offline limits', () => {
  it('mirror the shared limits', () => {
    expect(OFFLINE_LIMITS).toEqual(offline);
  });
});

describe('year range', () => {
  it('mirrors the shared limits', () => {
    expect(YEAR_RANGE).toEqual(months.year);
  });
});

describe('bulk limits', () => {
  it('fit one sync batch', () => {
    expect(BULK_LIMITS.maxRows).toBe(limits.maxOperations);
  });
});
