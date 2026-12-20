import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { SpaceProvider } from '@dunari/core/sync/SpaceContext';
import { SplashScreen } from './SplashScreen';
import { StatusScreen } from './StatusScreen';
import { WorkspaceScreen } from './WorkspaceScreen';

export function AppScreen() {
  const { signOut } = useAuth();

  return (
    <SpaceProvider
      loading={<SplashScreen />}
      failed={(retry, reason) => (
        <StatusScreen
          title={
            reason === 'offline'
              ? SCREEN_TEXTS.loadOffline
              : SCREEN_TEXTS.loadFailed
          }
          action={{ label: ACCOUNT_TEXTS.retry, onPress: retry }}
          secondary={{
            label: ACCOUNT_TEXTS.signOut,
            onPress: () => void signOut(),
          }}
        />
      )}
    >
      <WorkspaceScreen />
    </SpaceProvider>
  );
}
