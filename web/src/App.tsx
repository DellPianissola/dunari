import { lazy, type ReactNode, Suspense, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { SpaceProvider } from '@dunari/core/sync/SpaceContext';
import { ScreenBoundary } from './components/ScreenBoundary';
import { keepInviteLink } from './invite';
import { AuthForm } from './pages/auth/AuthForm';
import { AuthLayout } from './pages/auth/AuthLayout';
import { ConfirmEmail } from './pages/auth/ConfirmEmail';
import { ForgotPassword } from './pages/auth/ForgotPassword';
import { ResetPassword } from './pages/auth/ResetPassword';
import { Splash, Unreachable } from './pages/StatusPage';
import { PATHS, useRoute } from './routes';
import { rememberSession } from './sessionHint';
// Before Mantine's sheet: loaded with the lazy shell it would win the cascade.
import './pages/app/app.css';
import './pages/app/tools.css';

const loadShell = () => import('./pages/app/AppShell');
const AppShell = lazy(async () => ({ default: (await loadShell()).AppShell }));

const OPEN_PAGES: Record<string, () => ReactNode> = {
  [PATHS.forgotPassword]: ForgotPassword,
  [PATHS.confirmEmail]: ConfirmEmail,
  [PATHS.resetPassword]: ResetPassword,
};

function Session() {
  const { status, user, retry } = useAuth();
  const settled = status === 'signedIn' || status === 'signedOut';
  const route = useRoute(settled ? status === 'signedIn' : null);

  useEffect(() => {
    if (settled) rememberSession(status === 'signedIn');
  }, [settled, status]);

  useEffect(() => {
    void loadShell().catch(() => undefined);
  }, []);

  if (status === 'loading') return <Splash />;
  if (status === 'unreachable') {
    return (
      <Unreachable title={ACCOUNT_TEXTS.unreachableTitle} onRetry={retry} />
    );
  }
  const OpenPage = OPEN_PAGES[route];
  if (OpenPage) {
    return (
      <AuthLayout>
        <OpenPage />
      </AuthLayout>
    );
  }
  if (status === 'signedOut') {
    return (
      <AuthLayout>
        <AuthForm mode={route === PATHS.signUp ? 'signUp' : 'signIn'} />
      </AuthLayout>
    );
  }
  if (!user) return <Splash />;
  return (
    <SpaceProvider
      key={user.id}
      loading={<Splash />}
      failed={(again, reason) =>
        reason === 'offline' ? (
          <Unreachable
            title={ACCOUNT_TEXTS.unreachableTitle}
            lead={SCREEN_TEXTS.loadOffline}
            onRetry={again}
          />
        ) : (
          <Unreachable title={SCREEN_TEXTS.loadFailed} onRetry={again} />
        )
      }
    >
      <ScreenBoundary
        fallback={
          <Unreachable
            title={SCREEN_TEXTS.openFailed}
            onRetry={() => window.location.reload()}
          />
        }
      >
        <Suspense fallback={<Splash />}>
          <AppShell path={route} />
        </Suspense>
      </ScreenBoundary>
    </SpaceProvider>
  );
}

export function App() {
  useState(keepInviteLink);
  return (
    <AuthProvider>
      <Session />
    </AuthProvider>
  );
}
