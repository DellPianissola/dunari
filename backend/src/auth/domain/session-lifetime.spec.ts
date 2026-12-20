import { sessionExpiry } from './session-lifetime';

const DAY = 24 * 60 * 60 * 1000;
const LIFETIME = { refreshTtlMs: 30 * DAY, maxMs: 90 * DAY };
const CREATED = new Date('2026-01-01T00:00:00.000Z');
const after = (days: number) => new Date(CREATED.getTime() + days * DAY);

describe('sessionExpiry', () => {
  it('slides by the refresh window while far from the ceiling', () => {
    expect(sessionExpiry(CREATED, after(10), LIFETIME)).toEqual(after(40));
  });

  it('never goes past the ceiling', () => {
    expect(sessionExpiry(CREATED, after(80), LIFETIME)).toEqual(after(90));
  });

  it('ends the session at the ceiling', () => {
    expect(sessionExpiry(CREATED, after(90), LIFETIME)).toBeNull();
    expect(sessionExpiry(CREATED, after(120), LIFETIME)).toBeNull();
  });
});
