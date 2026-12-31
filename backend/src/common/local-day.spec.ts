import { localDay } from './local-day';

describe('localDay', () => {
  it('reads the day on the clock of the timezone, not on UTC', () => {
    const lateInBrazil = new Date('2026-12-11T01:30:00.000Z');

    expect(localDay(lateInBrazil, 'America/Sao_Paulo')).toBe('2026-12-10');
    expect(localDay(lateInBrazil, 'UTC')).toBe('2026-12-11');
  });
});
