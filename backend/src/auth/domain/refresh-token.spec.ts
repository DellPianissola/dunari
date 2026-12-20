import {
  formatRefreshToken,
  hashSecret,
  newSecret,
  parseRefreshToken,
  secretMatches,
} from './refresh-token';

const SESSION = '0d0e7f4a-6a0e-4a53-9a3e-0f2f3d6f8a11';

describe('refresh token', () => {
  it('round-trips the session and the secret', () => {
    const secret = newSecret();
    expect(parseRefreshToken(formatRefreshToken(SESSION, secret))).toEqual({
      sessionId: SESSION,
      secret,
    });
  });

  it.each([undefined, 42, '', 'no-dot', `${SESSION}.`, 'not-a-uuid.secret'])(
    'refuses %p',
    (token) => {
      expect(parseRefreshToken(token)).toBeNull();
    },
  );

  it('matches only the secret that was hashed', () => {
    const secret = newSecret();
    expect(secretMatches(secret, hashSecret(secret))).toBe(true);
    expect(secretMatches(newSecret(), hashSecret(secret))).toBe(false);
  });
});
