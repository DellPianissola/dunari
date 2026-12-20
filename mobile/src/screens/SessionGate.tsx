import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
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
        <StatusScreen
          title={ACCOUNT_TEXTS.unreachableTitle}
          lead={ACCOUNT_TEXTS.unreachableLead}
          action={{ label: ACCOUNT_TEXTS.retry, onPress: retry }}
        />
      );
    case 'signedOut':
      return <SignedOutScreens />;
    case 'signedIn':
      return <AppScreen />;
  }
}
