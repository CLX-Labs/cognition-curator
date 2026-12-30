import React, { useEffect, useState } from 'react';
import { ActivityIndicator, type ColorValue } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Text } from './text';

/** The way in, on the welcome pages. */
export function SignIn({
  busy,
  blocked,
  color,
  onApple,
}: {
  busy: boolean;
  /** An account is being deleted, so nobody can sign in yet. */
  blocked: boolean;
  /** What is legible on the page behind it. */
  color: ColorValue;
  onApple(): void;
}) {
  const [available, setAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    void AppleAuthentication.isAvailableAsync()
      .then((value) => {
        if (active) setAvailable(value);
      })
      .catch(() => {
        if (active) setAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);
  if (available)
    return (
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={27}
        style={{ width: '100%', height: 54, opacity: busy || blocked ? 0.5 : 1 }}
        onPress={() => {
          if (!busy && !blocked) onApple();
        }}
      />
    );
  if (available === null || busy) return <ActivityIndicator color={color} style={{ height: 54 }} />;
  return (
    <Text style={{ minHeight: 54, fontSize: 16, textAlign: 'center', color }}>
      Sign in with Apple is not available on this device.
    </Text>
  );
}
