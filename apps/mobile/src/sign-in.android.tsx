import React from 'react';
import { ActivityIndicator } from 'react-native';
import type { SignIn as SignInComponent } from './sign-in';
import { Text } from './text';

/**
 * Accounts exist only through Sign in with Apple, which has no Android version, so
 * this says where the app can be used and offers no button that cannot work.
 */
export function SignIn({ busy, color }: React.ComponentProps<typeof SignInComponent>) {
  if (busy) return <ActivityIndicator color={color} style={{ height: 54 }} />;
  return (
    <Text
      style={{
        minHeight: 54,
        fontSize: 16,
        lineHeight: 22,
        fontWeight: '500',
        textAlign: 'center',
        color,
      }}
    >
      Recollect signs in with Apple.{'\n'}Continue on your iPhone or iPad.
    </Text>
  );
}
