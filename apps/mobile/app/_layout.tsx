import React from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { StoreProvider, useStore } from '../src/store';
import Login from '../src/login';
import { colors, s, Text } from '../src/ui';
import { AppUpdateProvider, UpdateNotice } from '../src/app-updates';
import { fonts, TypographyContext } from '../src/brand';
import { ProfileProvider } from '../src/profile';
import { AccountDeletionRecoveryScreen } from '../src/account-deletion';
import TokenPurchaseObserver from '../src/token-purchase-observer';
import LaunchScreen from '../src/launch-screen';
import { useReducedMotion } from '../src/use-reduced-motion';
import archivoRegular from '../assets/fonts/Archivo-Regular.ttf';
import archivoMedium from '../assets/fonts/Archivo-Medium.ttf';
import archivoBold from '../assets/fonts/Archivo-Bold.ttf';
import archivoExtraBold from '../assets/fonts/Archivo-ExtraBold.ttf';
import archivoDisplay from '../assets/fonts/ArchivoDisplay-ExtraBold.ttf';
import archivoAnswer from '../assets/fonts/ArchivoAnswer-ExtraBold.ttf';
import archivoPoster from '../assets/fonts/ArchivoPoster-ExtraBold.ttf';

const brandFonts = {
  [fonts.regular]: archivoRegular,
  [fonts.medium]: archivoMedium,
  [fonts.bold]: archivoBold,
  [fonts.extraBold]: archivoExtraBold,
  [fonts.display]: archivoDisplay,
  [fonts.answer]: archivoAnswer,
  [fonts.poster]: archivoPoster,
};

export const unstable_settings = { initialRouteName: '(tabs)' };

function AppNavigation() {
  const { ready, session, initializationError, repository, deletionRecovery } = useStore();
  if (!ready) return <LaunchScreen />;
  if (deletionRecovery && !deletionRecovery.localCleared) return <AccountDeletionRecoveryScreen />;
  if (initializationError)
    return (
      <View style={[s.safe, { padding: 20, justifyContent: 'center', gap: 14 }]}>
        <Text accessibilityRole="header" style={s.title}>
          Your library needs attention
        </Text>
        <Text style={s.body}>{initializationError}</Text>
        <Text style={s.body}>
          Your stored data has been preserved. Close and reopen the app to retry.
        </Text>
      </View>
    );
  if (!session) return <Login />;
  if (!repository) return <LaunchScreen message="Opening your library…" />;
  return (
    <Stack
      key={session.user.id}
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      {/* Card swipes must never dismiss a review session. */}
      <Stack.Screen
        name="review"
        options={{ gestureEnabled: false, fullScreenGestureEnabled: false }}
      />
      <Stack.Screen
        name="review/[id]"
        options={{ gestureEnabled: false, fullScreenGestureEnabled: false }}
      />
    </Stack>
  );
}
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(brandFonts);
  // Read during launch, so the first screen already knows whether to move.
  useReducedMotion();
  return (
    <SafeAreaProvider>
      <TypographyContext.Provider value={fontsLoaded}>
        <StoreProvider>
          <ProfileProvider>
            <AppUpdateProvider>
              <TokenPurchaseObserver />
              <StatusBar style="dark" />
              <View style={{ flex: 1 }}>
                {fontsLoaded || fontError ? <AppNavigation /> : <LaunchScreen />}
                <UpdateNotice />
              </View>
            </AppUpdateProvider>
          </ProfileProvider>
        </StoreProvider>
      </TypographyContext.Provider>
    </SafeAreaProvider>
  );
}
