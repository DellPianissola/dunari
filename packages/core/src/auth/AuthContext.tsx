import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { PublicUser } from '@dunari/contracts/auth';
import * as authApi from '../api/auth';
import {
  isSessionRejected,
  listenSessionLost,
  setAccessToken,
} from '../api/client';
import { forgetUser, keepUser, restoreUser, wipeLocal } from './localAccount';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'unreachable';

export class SignedUpWithoutSessionError extends Error {}

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
}

interface AuthValue {
  status: AuthStatus;
  user: PublicUser | null;
  signIn(email: string, password: string): Promise<void>;
  signUp(input: SignUpInput): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(password: string): Promise<void>;
  refreshUser(): Promise<void>;
  retry(): void;
}

const AuthContext = createContext<AuthValue | null>(null);

interface Props {
  children: ReactNode;
  onSessionEnd?: () => void;
}

export function AuthProvider({ children, onSessionEnd }: Props) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<PublicUser | null>(null);
  const [attempt, setAttempt] = useState(0);

  const close = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setStatus('signedOut');
    onSessionEnd?.();
  }, [onSessionEnd]);

  const end = useCallback(() => {
    void forgetUser();
    close();
  }, [close]);

  const enter = useCallback((signedIn: PublicUser) => {
    setUser(signedIn);
    setStatus('signedIn');
  }, []);

  useEffect(() => {
    let alive = true;
    listenSessionLost(end);
    const boot = async () => {
      const saved = await restoreUser();
      if (alive && saved) enter(saved);
      try {
        const fresh = await authApi.me();
        await keepUser(fresh);
        if (alive) enter(fresh);
      } catch (error) {
        if (alive && !saved && !isSessionRejected(error)) {
          setStatus('unreachable');
        }
      }
    };
    void boot();
    return () => {
      alive = false;
      listenSessionLost(null);
    };
  }, [attempt, end, enter]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const signedIn = await authApi.login({ email, password });
      await keepUser(signedIn);
      enter(signedIn);
    },
    [enter],
  );

  const signUp = useCallback(
    async (input: SignUpInput) => {
      await authApi.register(input);
      try {
        await signIn(input.email, input.password);
      } catch {
        throw new SignedUpWithoutSessionError();
      }
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    await authApi.logout().catch(() => undefined);
    await wipeLocal();
    close();
  }, [close]);

  const deleteAccount = useCallback(
    async (password: string) => {
      await authApi.deleteAccount(password);
      await wipeLocal();
      close();
    },
    [close],
  );

  const refreshUser = useCallback(async () => {
    const fresh = await authApi.me();
    await keepUser(fresh);
    setUser(fresh);
  }, []);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((count) => count + 1);
  }, []);

  const value = useMemo(
    () => ({
      status,
      user,
      signIn,
      signUp,
      signOut,
      deleteAccount,
      refreshUser,
      retry,
    }),
    [status, user, signIn, signUp, signOut, deleteAccount, refreshUser, retry],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth() fora de <AuthProvider>.');
  return value;
}
