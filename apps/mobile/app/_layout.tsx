import React from 'react';
import { useColorScheme, View } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { restoreAppearance } from '../src/appearance';
import { StoreProvider, useStore } from '../src/store';
import Login from '../src/login';
import { Text } from '../src/ui';
import { AppUpdateProvider, UpdateNotice } from '../src/app-updates';
import { fonts, TypographyContext } from '../src/brand';
import { ProfileProvider } from '../src/profile';
import { AccountDeletionRecoveryScreen } from '../src/account-deletion';
import TokenPurchaseObserver from '../src/token-purchase-observer';
import LaunchScreen from '../src/launch-screen';
import { sheetRoutes } from '../src/sheet-routes';
import { useReducedMotion } from '../src/use-reduced-motion';
import archivoDisplay from '../assets/fonts/ArchivoDisplay-ExtraBold.ttf';
import archivoAnswer from '../assets/fonts/ArchivoAnswer-ExtraBold.ttf';
import archivoPoster from '../assets/fonts/ArchivoPoster-ExtraBold.ttf';
import { useSharedStyles } from '../src/shared-styles';
import { useColors } from '../src/theme';

const brandFonts = {
  [fonts.display]: archivoDisplay,
  [fonts.answer]: archivoAnswer,
  [fonts.poster]: archivoPoster,
};

// Before anything is drawn, so a saved choice never flashes the other one.
restoreAppearance();

export const unstable_settings = { initialRouteName: '(tabs)' };

/** Card swipes must never dismiss a review session. */
const fullScreen = {
  headerShown: false,
  gestureEnabled: false,
  fullScreenGestureEnabled: false,
  animation: 'fade',
} as const;

function AppNavigation() {
  const colors = useColors();
  const s = useSharedStyles();
  const { ready, session, initializationError, repository, deletionRecovery } = useStore();
  if (!ready) return <LaunchScreen />;
  if (deletionRecovery && !deletionRecovery.localCleared) return <AccountDeletionRecoveryScreen />;
  if (initializationError)
    return (
      <View style={[s.safe, { padding: 20, justifyContent: 'center', gap: 14 }]}>
        <Text accessibilityRole="header" style={s.sectionTitle}>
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
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="review" options={fullScreen} />
      <Stack.Screen name="review/[id]" options={fullScreen} />
      {Object.entries(sheetRoutes).map(([name, options]) => (
        <Stack.Screen key={name} name={name} options={options} />
      ))}
    </Stack>
  );
}
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(brandFonts);
  // Navigation bars take their own appearance from the theme. Their colours are set per page.
  const theme = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme;
  // Read during launch, so the first screen already knows whether to move.
  useReducedMotion();
  return (
    <SafeAreaProvider>
      <TypographyContext.Provider value={fontsLoaded}>
        <StoreProvider>
          <ProfileProvider>
            <AppUpdateProvider>
              <TokenPurchaseObserver />
              <StatusBar style="auto" />
              <ThemeProvider value={theme}>
                <View style={{ flex: 1 }}>
                  {fontsLoaded || fontError ? <AppNavigation /> : <LaunchScreen />}
                  <UpdateNotice />
                </View>
              </ThemeProvider>
            </AppUpdateProvider>
          </ProfileProvider>
        </StoreProvider>
      </TypographyContext.Provider>
    </SafeAreaProvider>
  );
}
