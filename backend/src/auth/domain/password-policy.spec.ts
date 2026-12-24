import policy from '../../../../shared/password-policy.json';
import { PASSWORD_POLICY, passwordViolation } from './password-policy';

describe('password policy', () => {
  it('matches the shared contract', () => {
    expect(PASSWORD_POLICY.minLength).toBe(policy.minLength);
    expect(PASSWORD_POLICY.maxLength).toBe(policy.maxLength);
    expect([...PASSWORD_POLICY.requires]).toEqual(policy.requires);
  });

  it.each(policy.cases)('judges "$password"', ({ password, ok }) => {
    expect(passwordViolation(password) === null).toBe(ok);
  });

  it('refuses a password above the ceiling', () => {
    expect(
      passwordViolation(`a1${'x'.repeat(policy.maxLength)}`),
    ).not.toBeNull();
  });
});
