import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { SignInScreen } from './SignInScreen';
import { SignUpScreen } from './SignUpScreen';

export function SignedOutScreens() {
  const [signingUp, setSigningUp] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!signingUp) return;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        setSigningUp(false);
        return true;
      },
    );
    return () => subscription.remove();
  }, [signingUp]);

  if (signingUp) {
    return (
      <SignUpScreen
        onSignIn={(next) => {
          setNotice(next);
          setSigningUp(false);
        }}
      />
    );
  }
  return (
    <SignInScreen
      notice={notice}
      onSignUp={() => {
        setNotice(null);
        setSigningUp(true);
      }}
    />
  );
}
