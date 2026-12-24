import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { SpaceProvider } from '@dunari/core/sync/SpaceContext';
import { Arrival } from '../components/Arrival';
import { SplashScreen } from './SplashScreen';
import { StatusScreen } from './StatusScreen';
import { WorkspaceScreen } from './WorkspaceScreen';

export function AppScreen() {
  const { signOut, user } = useAuth();

  if (!user) return <SplashScreen />;
  return (
    <SpaceProvider
      key={user.id}
      loading={<SplashScreen />}
      failed={(retry, reason) => (
        <Arrival>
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
        </Arrival>
      )}
    >
      <Arrival>
        <WorkspaceScreen />
      </Arrival>
    </SpaceProvider>
  );
}
