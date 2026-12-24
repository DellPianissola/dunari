import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet } from 'react-native';
import { DuneBackdrop } from '../components/brand/DuneBackdrop';
import { Turn } from '../components/Turn';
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

  return (
    <DuneBackdrop>
      <Turn whole order={away ? '1' : '0'} style={styles.screen}>
        {screen === 'signUp' ? (
          <SignUpScreen
            onSignIn={(next) => {
              setNotice(next);
              setScreen('signIn');
            }}
          />
        ) : null}
        {screen === 'forgot' ? (
          <ForgotPasswordScreen onSignIn={() => setScreen('signIn')} />
        ) : null}
        {screen === 'signIn' ? (
          <SignInScreen
            notice={notice}
            onSignUp={() => leaveTo('signUp')}
            onForgot={() => leaveTo('forgot')}
          />
        ) : null}
      </Turn>
    </DuneBackdrop>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
