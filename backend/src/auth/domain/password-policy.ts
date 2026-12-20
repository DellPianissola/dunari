export const PASSWORD_POLICY = {
  minLength: 8,
  maxLength: 128,
  requires: ['letter', 'digit'],
} as const;

const CHECKS: Record<(typeof PASSWORD_POLICY.requires)[number], RegExp> = {
  letter: /\p{L}/u,
  digit: /\d/,
};

export function passwordViolation(password: string): string | null {
  if (password.length < PASSWORD_POLICY.minLength) {
    return `A senha precisa de pelo menos ${PASSWORD_POLICY.minLength} caracteres.`;
  }
  if (password.length > PASSWORD_POLICY.maxLength) {
    return `A senha aceita no máximo ${PASSWORD_POLICY.maxLength} caracteres.`;
  }
  const missing = PASSWORD_POLICY.requires.some(
    (rule) => !CHECKS[rule].test(password),
  );
  return missing ? 'A senha precisa de letras e números.' : null;
}
