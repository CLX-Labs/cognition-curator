import React from 'react';
import { Stack } from 'expo-router';
import { stackOptions } from './sheet-routes';
import { useColors } from './theme';

/** Each tab has its own system navigation bar. Its pages describe it with `Screen`. */
export default function TabStack() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{ ...stackOptions, contentStyle: { backgroundColor: colors.background } }}
    />
  );
}
