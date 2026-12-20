import type { ExecutionContext } from '@nestjs/common';
import { accountTracker, hasNoAccount } from './throttling';

const request = (body: unknown) => ({ body });
const context = (body: unknown) =>
  ({
    switchToHttp: () => ({ getRequest: () => request(body) }),
  }) as unknown as ExecutionContext;

describe('account throttling', () => {
  it('tracks the same account whatever the case or the spaces', () => {
    expect(accountTracker(request({ email: ' Paul@Dunari.test ' }))).toBe(
      accountTracker(request({ email: 'paul@dunari.test' })),
    );
    expect(accountTracker(request({ email: 'chani@dunari.test' }))).not.toBe(
      accountTracker(request({ email: 'paul@dunari.test' })),
    );
  });

  it('never carries the e-mail in the tracker', () => {
    expect(accountTracker(request({ email: 'paul@dunari.test' }))).toMatch(
      /^[0-9a-f]{64}$/,
    );
  });

  it.each([undefined, {}, { email: 42 }, { email: '  ' }])(
    'is skipped for the body %p',
    (body) => {
      expect(hasNoAccount(context(body))).toBe(true);
    },
  );

  it('applies when the body names an account', () => {
    expect(hasNoAccount(context({ email: 'paul@dunari.test' }))).toBe(false);
  });
});
