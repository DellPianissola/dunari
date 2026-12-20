export const PASSWORD_POLICY = {
  minLength: 8,
  maxLength: 128,
  requires: ['letter', 'digit'],
} as const;

export interface PasswordCheck {
  label: string;
  met: boolean;
}

export function passwordChecks(password: string): PasswordCheck[] {
  const { minLength, maxLength } = PASSWORD_POLICY;
  return [
    {
      label: `${minLength} caracteres ou mais`,
      met: password.length >= minLength,
    },
    { label: 'Uma letra', met: /\p{L}/u.test(password) },
    { label: 'Um número', met: /\d/.test(password) },
    ...(password.length > maxLength
      ? [{ label: `No máximo ${maxLength} caracteres`, met: false }]
      : []),
  ];
}

export function passwordAccepted(password: string): boolean {
  return passwordChecks(password).every((check) => check.met);
}
