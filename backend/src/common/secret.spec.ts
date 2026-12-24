import { hashSecret, newSecret, secretMatches } from './secret';

describe('secret', () => {
  it('matches only the secret that was hashed', () => {
    const secret = newSecret();
    expect(secretMatches(secret, hashSecret(secret))).toBe(true);
    expect(secretMatches(newSecret(), hashSecret(secret))).toBe(false);
  });
});
