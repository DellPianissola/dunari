import policy from '../../../../shared/password-policy.json';
import { PASSWORD_POLICY, passwordAccepted, passwordChecks } from './password';

describe('password checklist', () => {
  it('mirrors the shared policy', () => {
    expect(PASSWORD_POLICY).toEqual({
      minLength: policy.minLength,
      maxLength: policy.maxLength,
      requires: policy.requires,
    });
    expect(passwordChecks('')).toHaveLength(policy.requires.length + 1);
  });

  it.each(policy.cases)(
    'judges "$password" like the backend',
    ({ password, ok }) => {
      expect(passwordAccepted(password)).toBe(ok);
    },
  );

  it('names the ceiling only when the password goes over it', () => {
    const { maxLength } = PASSWORD_POLICY;
    const atLimit = passwordChecks(`a1${'x'.repeat(maxLength - 2)}`);
    const over = passwordChecks(`a1${'x'.repeat(maxLength - 1)}`);

    expect(atLimit.every((check) => check.met)).toBe(true);
    expect(atLimit).toHaveLength(policy.requires.length + 1);
    expect(over.filter((check) => !check.met)).toEqual([
      { label: `No máximo ${maxLength} caracteres`, met: false },
    ]);
    expect(over[0]).toEqual({
      label: `${PASSWORD_POLICY.minLength} caracteres ou mais`,
      met: true,
    });
  });

  it('counts an accented letter as a letter', () => {
    expect(passwordChecks('ção12345')[1].met).toBe(true);
    expect(passwordAccepted('12345678')).toBe(false);
  });
});
