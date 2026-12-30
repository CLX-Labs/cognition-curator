import React from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { stackOptions } from './sheet-routes';
import { useColors } from './theme';

/** Each tab's pages. Measured again here, because they end at the navigation bar. */
export default function TabStack() {
  const colors = useColors();
  return (
    <SafeAreaProvider>
      <Stack
        screenOptions={{ ...stackOptions, contentStyle: { backgroundColor: colors.background } }}
      />
    </SafeAreaProvider>
  );
}
