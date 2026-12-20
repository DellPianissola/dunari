import limits from '../../../../shared/ledger.json';
import { LEDGER_LIMITS } from './limits';

describe('ledger limits', () => {
  it('mirror the shared limits', () => {
    expect(LEDGER_LIMITS).toEqual(limits);
  });
});
