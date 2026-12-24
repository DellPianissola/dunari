import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { ForgotPasswordScreen } from './ForgotPasswordScreen';
import { SignInScreen } from './SignInScreen';
import { SignUpScreen } from './SignUpScreen';

type Screen = 'signIn' | 'signUp' | 'forgot';

export function SignedOutScreens() {
  const [screen, setScreen] = useState<Screen>('signIn');
  const [notice, setNotice] = useState<string | null>(null);
  const away = screen !== 'signIn';

  useEffect(() => {
    if (!away) return;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        setScreen('signIn');
        return true;
      },
    );
    return () => subscription.remove();
  }, [away]);

  const leaveTo = (next: Screen) => {
    setNotice(null);
    setScreen(next);
  };

  if (screen === 'signUp') {
    return (
      <SignUpScreen
        onSignIn={(next) => {
          setNotice(next);
          setScreen('signIn');
        }}
      />
    );
  }
  if (screen === 'forgot') {
    return <ForgotPasswordScreen onSignIn={() => setScreen('signIn')} />;
  }
  return (
    <SignInScreen
      notice={notice}
      onSignUp={() => leaveTo('signUp')}
      onForgot={() => leaveTo('forgot')}
    />
  );
}
