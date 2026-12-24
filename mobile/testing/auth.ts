import type { useAuth } from '@dunari/core/auth/AuthContext';

type AuthValue = ReturnType<typeof useAuth>;

export const USER = {
  id: 'ana',
  name: 'Ana Souza',
  email: 'ana@dunari.app',
  emailVerified: true,
  canImportSheets: false,
};

export function authValue(patch: Partial<AuthValue> = {}): AuthValue {
  return {
    status: 'signedOut',
    user: null,
    signIn: jest.fn(),
    signUp: jest.fn(),
    signOut: jest.fn(),
    deleteAccount: jest.fn(),
    refreshUser: jest.fn(),
    retry: jest.fn(),
    ...patch,
  };
}
