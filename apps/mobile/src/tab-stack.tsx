import React from 'react';
import { Stack } from 'expo-router';
import { colors } from './brand';

/** Each tab has its own system navigation bar. Its pages describe it with `Screen`. */
export default function TabStack() {
  return <Stack screenOptions={{ contentStyle: { backgroundColor: colors.background } }} />;
}
