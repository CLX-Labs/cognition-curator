import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, useColorScheme, View } from 'react-native';

import { Text } from './text';
import { createStyles, useColors } from './theme';

/** As the native splash in app.config.ts, so launch reads as one screen. */
const ICON = 160;

/** Shown between the splash and the app. Progress only appears if it takes a while. */
export default function LaunchScreen({ message }: { message?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const dark = useColorScheme() === 'dark';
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
        source={dark ? require('../assets/splash-dark.png') : require('../assets/icon.png')}
        resizeMode="contain"
        style={{ width: ICON, height: ICON }}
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

const useStyles = createStyles((colors) => ({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.splash,
  },
  progress: { position: 'absolute', bottom: '18%', alignItems: 'center', gap: 12 },
  message: { fontSize: 16, lineHeight: 22, fontWeight: '500' },
}));
