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

  const end = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setStatus('signedOut');
    onSessionEnd?.();
  }, [onSessionEnd]);

  useEffect(() => {
    let alive = true;
    listenSessionLost(end);
    authApi
      .me()
      .then((signedIn) => {
        if (!alive) return;
        setUser(signedIn);
        setStatus('signedIn');
      })
      .catch((error: unknown) => {
        if (!alive) return;
        if (!isSessionRejected(error)) setStatus('unreachable');
      });
    return () => {
      alive = false;
      listenSessionLost(null);
    };
  }, [attempt, end]);

  const signIn = useCallback(async (email: string, password: string) => {
    const signedIn = await authApi.login({ email, password });
    setUser(signedIn);
    setStatus('signedIn');
  }, []);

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
    end();
  }, [end]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((count) => count + 1);
  }, []);

  const value = useMemo(
    () => ({ status, user, signIn, signUp, signOut, retry }),
    [status, user, signIn, signUp, signOut, retry],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth() fora de <AuthProvider>.');
  return value;
}
