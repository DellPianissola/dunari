import { AuthProvider, useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { SpaceProvider } from '@dunari/core/sync/SpaceContext';
import { AppShell } from './pages/app/AppShell';
import { AuthForm } from './pages/auth/AuthForm';
import { AuthLayout } from './pages/auth/AuthLayout';
import { Splash, Unreachable } from './pages/StatusPage';
import { PATHS, useRoute } from './routes';

function Session() {
  const { status, user, retry } = useAuth();
  const settled = status === 'signedIn' || status === 'signedOut';
  const route = useRoute(settled ? status === 'signedIn' : null);

  if (status === 'loading') return <Splash />;
  if (status === 'unreachable') {
    return (
      <Unreachable
        title={ACCOUNT_TEXTS.unreachableTitle}
        lead={ACCOUNT_TEXTS.unreachableLead}
        onRetry={retry}
      />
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
      <AppShell path={route} />
    </SpaceProvider>
  );
}

export function App() {
  return (
    <AuthProvider>
      <Session />
    </AuthProvider>
  );
}
