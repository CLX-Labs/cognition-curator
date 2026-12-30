import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { colors } from './brand';
import { Text } from './text';

/** Matches the native splash in app.config.ts, so launch reads as one screen. */
const SPLASH = { background: '#F7F5F0', icon: 160 };

/** Shown between the splash and the app. Progress only appears if it takes a while. */
export default function LaunchScreen({ message }: { message?: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 700);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View
      accessible
      accessibilityLabel={message ?? 'Opening Recollect'}
      accessibilityState={{ busy: true }}
      style={styles.screen}
    >
      <Image
        source={require('../assets/icon.png')}
        resizeMode="contain"
        style={{ width: SPLASH.icon, height: SPLASH.icon }}
      />
      {slow && (
        <View style={styles.progress}>
          <ActivityIndicator color={colors.ink} />
          {!!message && <Text style={styles.message}>{message}</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SPLASH.background,
  },
  progress: { position: 'absolute', bottom: '18%', alignItems: 'center', gap: 12 },
  message: { fontSize: 16, lineHeight: 22, fontWeight: '500' },
});
