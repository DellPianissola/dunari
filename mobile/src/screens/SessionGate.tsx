import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { Arrival } from '../components/Arrival';
import { AppScreen } from './AppScreen';
import { SignedOutScreens } from './SignedOutScreens';
import { SplashScreen } from './SplashScreen';
import { StatusScreen } from './StatusScreen';

export function SessionGate() {
  const { status, retry } = useAuth();

  switch (status) {
    case 'loading':
      return <SplashScreen />;
    case 'unreachable':
      return (
        <Arrival key={status}>
          <StatusScreen
            title={ACCOUNT_TEXTS.unreachableTitle}
            action={{ label: ACCOUNT_TEXTS.retry, onPress: retry }}
          />
        </Arrival>
      );
    case 'signedOut':
      return (
        <Arrival key={status}>
          <SignedOutScreens />
        </Arrival>
      );
    case 'signedIn':
      return <AppScreen />;
  }
}
