import limits from '../../../../shared/ledger.json';
import offline from '../../../../shared/offline.json';
import { LEDGER_LIMITS, OFFLINE_LIMITS } from './limits';

describe('ledger limits', () => {
  it('mirror the shared limits', () => {
    expect(LEDGER_LIMITS).toEqual(limits);
  });
});

describe('offline limits', () => {
  it('mirror the shared limits', () => {
    expect(OFFLINE_LIMITS).toEqual(offline);
  });
});
