import budgets from '../../../../shared/budgets.json';
import shares from '../../../../shared/income-share.json';
import { sharePeakBps, spansOverlap } from './spans';

const span = ([startMonth, endMonth]: (string | null)[]) => ({
  startMonth: startMonth as string,
  endMonth,
});

describe('spansOverlap (shared/budgets.json)', () => {
  it.each(budgets.overlap)('$a and $b: $overlaps', ({ a, b, overlaps }) => {
    expect(spansOverlap(span(a), span(b))).toBe(overlaps);
    expect(spansOverlap(span(b), span(a))).toBe(overlaps);
  });
});

describe('sharePeakBps (shared/income-share.json)', () => {
  it.each(shares.peak)('$span: $peakBps', (item) => {
    const others = item.others.map((other) => ({
      ...span(other.span),
      percentBps: other.percentBps,
    }));
    expect(sharePeakBps(span(item.span), others)).toBe(item.peakBps);
  });
});
