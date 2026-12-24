import { isEmail } from 'class-validator';
import { normalizeEmail } from '../auth/domain/email';
import { passwordViolation } from '../auth/domain/password-policy';

export interface ReviewCredentials {
  email: string;
  password: string;
}

export type ReviewSetup =
  | { kind: 'off' }
  | { kind: 'invalid'; reason: string }
  | { kind: 'on'; credentials: ReviewCredentials };

export function reviewSetup(env: NodeJS.ProcessEnv): ReviewSetup {
  const email = normalizeEmail(env.REVIEW_EMAIL ?? '');
  const password = env.REVIEW_PASSWORD ?? '';
  const invalid = (reason: string) => ({ kind: 'invalid' as const, reason });

  if (!email && !password) return { kind: 'off' };
  if (!email || !password) {
    return invalid('REVIEW_EMAIL e REVIEW_PASSWORD vão juntos: falta um.');
  }
  if (!isEmail(email)) return invalid('REVIEW_EMAIL não é um e-mail válido.');
  const violation = passwordViolation(password);
  if (violation) return invalid(`REVIEW_PASSWORD: ${violation}`);
  return { kind: 'on', credentials: { email, password } };
}
