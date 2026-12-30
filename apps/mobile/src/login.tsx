import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Linking,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DeletionReceiptNotice } from './account-deletion';
import { api, developmentAuthEnabled } from './api';
import { ink, isDeep, palettes, type CoverPalette } from './covers';
import { DeckCover } from './deck-cover';
import { Icon } from './icon';
import { Land, nativeDriver } from './motion';
import { PRIVACY_URL, SUPPORT_URL } from './public-links';
import { releaseStamp } from './release-panel';
import { useStore } from './store';
import { Text, fonts, reportError } from './ui';
import { useReducedMotion } from './use-reduced-motion';
import { createStyles } from './theme';
import { Alert } from './alert';

type PageArt = (props: { width: number; height: number }) => React.ReactNode;
/** Three things to know, each in a deck's colour. Signing in works from any of them. */
const pages: { title: string; palette: CoverPalette; art: PageArt }[] = [
  { title: 'Learn anything', palette: palettes.yellow, art: CoverFan },
  { title: 'Swipe to recall', palette: palettes.blue, art: SwipeCard },
  { title: 'Make it stick', palette: palettes.red, art: Returns },
];

export default function Login() {
  const styles = useStyles();
  const { deletionBusy } = useStore();
  const window = useWindowDimensions();
  const [available, setAvailable] = useState<boolean | null>(Platform.OS === 'ios' ? null : false);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const [room, setRoom] = useState(0);
  const offset = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let active = true;
    if (Platform.OS === 'ios')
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
  async function signIn(developmentEmail?: string) {
    setBusy(true);
    try {
      if (developmentEmail) await api.signInDevelopment(developmentEmail);
      else await api.signInApple();
    } catch (error) {
      if ((error as { code?: string }).code !== 'ERR_REQUEST_CANCELED') reportError(error);
    } finally {
      setBusy(false);
    }
  }
  function developmentSignIn() {
    Alert.prompt(
      'Development sign-in',
      undefined,
      (email) => {
        if (email.includes('@')) void signIn(email.trim());
      },
      'plain-text',
      '',
      'email-address',
    );
  }
  function help() {
    const open = (url: string) => void Linking.openURL(url).catch(reportError);
    Alert.alert('Recollect AI', releaseStamp, [
      { text: 'Privacy policy', onPress: () => open(PRIVACY_URL) },
      { text: 'Support', onPress: () => open(SUPPORT_URL) },
      ...(developmentAuthEnabled ? [{ text: 'Development', onPress: developmentSignIn }] : []),
      { text: 'Close', style: 'cancel' as const },
    ]);
  }
  const { palette } = pages[page]!;
  const light = isDeep(palette);
  const { width } = window;
  return (
    <View style={{ flex: 1, backgroundColor: pages[0]!.palette.ground }}>
      <StatusBar barStyle={light ? 'light-content' : 'dark-content'} />
      {/* The next page's colour washes over this one as it is pulled in. */}
      {pages.slice(1).map(({ palette }, index) => (
        <Animated.View
          key={index}
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: palette.ground,
              opacity: offset.interpolate({
                inputRange: [index * width, (index + 1) * width],
                outputRange: [0, 1],
                extrapolate: 'clamp',
              }),
            },
          ]}
        />
      ))}
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.top}>
          <View style={styles.brand}>
            <Image
              source={require('../assets/icon.png')}
              accessible={false}
              style={{ width: 28, height: 28, borderRadius: 7 }}
            />
            <Text style={{ fontSize: 17, fontWeight: '700', color: palette.text }}>
              Recollect AI
            </Text>
          </View>
          <DeletionReceiptNotice />
        </View>
        <View
          style={{ flex: 1 }}
          onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)}
        >
          <Animated.ScrollView
            horizontal
            pagingEnabled
            bounces={false}
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: offset } } }], {
              useNativeDriver: nativeDriver,
              listener: ({ nativeEvent }: { nativeEvent: { contentOffset: { x: number } } }) =>
                setPage(
                  Math.max(
                    0,
                    Math.min(pages.length - 1, Math.round(nativeEvent.contentOffset.x / width)),
                  ),
                ),
            })}
          >
            {room > 0 &&
              pages.map(({ title, palette, art: Art }) => (
                <View key={title} style={[styles.page, { width, height: room }]}>
                  <View style={styles.art}>
                    <Art width={width} height={room - TITLE_ROOM} />
                  </View>
                  <Text
                    accessibilityRole="header"
                    allowFontScaling={false}
                    adjustsFontSizeToFit
                    numberOfLines={2}
                    style={[styles.title, { color: palette.text }]}
                  >
                    {title}
                  </Text>
                </View>
              ))}
          </Animated.ScrollView>
        </View>
        <View
          accessible
          accessibilityLabel={'Page ' + (page + 1) + ' of ' + pages.length}
          style={styles.dots}
        >
          {pages.map((item, index) => (
            <View
              key={item.title}
              style={[
                styles.dot,
                { backgroundColor: palette.text, opacity: index === page ? 1 : 0.3 },
                index === page && { width: 22 },
              ]}
            />
          ))}
        </View>
        <View style={styles.actions}>
          {available ? (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={27}
              style={{ width: '100%', height: 54, opacity: busy || deletionBusy ? 0.5 : 1 }}
              onPress={() => {
                if (!busy && !deletionBusy) void signIn();
              }}
            />
          ) : available === null || busy ? (
            <ActivityIndicator color={palette.text} style={{ height: 54 }} />
          ) : (
            <Text style={[styles.unavailable, { color: palette.text }]}>
              {Platform.OS === 'ios'
                ? 'Sign in with Apple is not available on this device.'
                : 'Continue on iPhone or iPad with Sign in with Apple.'}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Privacy, support and version"
            onPress={help}
            hitSlop={8}
            style={({ pressed }) => [styles.help, pressed && { opacity: 0.6 }]}
          >
            <Text style={{ fontSize: 15, fontWeight: '600', color: palette.text }}>
              Privacy & help
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const fan = [
  { name: 'World capitals', color: palettes.blue.ground, lean: -11, x: -0.27, y: 0.07 },
  { name: 'Coffee basics', color: palettes.green.ground, lean: 10, x: 0.27, y: 0.09 },
  { name: 'Italian for travel', color: palettes.red.ground, lean: -2, x: 0, y: 0 },
];
function CoverFan({ width, height }: { width: number; height: number }) {
  const styles = useStyles();
  const cover = Math.min(width * 0.5, (height * 0.82) / 1.32, 240);
  return (
    <View style={{ width: cover, height: cover * 1.45 }}>
      {fan.map(({ name, color, lean, x, y }, index) => (
        <View
          key={name}
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                { translateX: width * x },
                { translateY: cover * y * 1.4 },
                { rotate: lean + 'deg' },
              ],
            },
          ]}
        >
          <Land index={index} style={styles.shadow}>
            <DeckCover deck={{ id: name, name, color }} width={cover} />
          </Land>
        </View>
      ))}
    </View>
  );
}

/** A card that shows the one gesture there is to learn. */
function SwipeCard({ width, height }: { width: number; height: number }) {
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const swing = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    const to = (toValue: number, delay: number) =>
      Animated.spring(swing, {
        toValue,
        delay,
        speed: 5,
        bounciness: 7,
        useNativeDriver: nativeDriver,
      });
    const loop = Animated.loop(
      Animated.sequence([to(1, 500), to(0, 500), to(-1, 300), to(0, 500)]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, swing]);
  const cardWidth = Math.min(width * 0.56, (height * 0.8) / 1.3, 250);
  const type = {
    fontSize: Math.round(cardWidth * 0.165),
    lineHeight: Math.round(cardWidth * 0.175),
  };
  const badge = (right: boolean) => (
    <Animated.View
      style={[
        styles.badge,
        right ? { right: width * 0.05 } : { left: width * 0.05 },
        {
          backgroundColor: right ? palettes.green.mark : palettes.yellow.ground,
          transform: [
            {
              scale: swing.interpolate({
                inputRange: right ? [0, 1] : [-1, 0],
                outputRange: right ? [0.8, 1.25] : [1.25, 0.8],
                extrapolate: 'clamp',
              }),
            },
          ],
        },
      ]}
    >
      <Icon name={right ? 'check' : 'again'} size={24} color={ink} weight="heavy" />
    </Animated.View>
  );
  return (
    <View style={{ width, alignItems: 'center', justifyContent: 'center' }}>
      {badge(false)}
      {badge(true)}
      <Animated.View
        style={[
          styles.shadow,
          {
            transform: [
              {
                translateX: swing.interpolate({ inputRange: [-1, 1], outputRange: [-46, 46] }),
              },
              {
                rotate: swing.interpolate({ inputRange: [-1, 1], outputRange: ['-9deg', '9deg'] }),
              },
            ],
          },
        ]}
      >
        <View style={[styles.demo, { width: cardWidth, height: cardWidth * 1.3 }]}>
          <View style={[styles.demoFront, { backgroundColor: palettes.pink.ground }]}>
            <Text
              allowFontScaling={false}
              style={[styles.demoText, type, { color: palettes.pink.text }]}
            >
              Capital of Peru?
            </Text>
          </View>
          <View style={styles.demoBack}>
            <Text
              allowFontScaling={false}
              style={[styles.demoText, type, { fontFamily: fonts.answer }]}
            >
              Lima
            </Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const returns = [
  { label: '1w', height: 0.3, palette: palettes.pink },
  { label: '2w', height: 0.42, palette: palettes.yellow },
  { label: '1m', height: 0.66, palette: palettes.sky },
  { label: '3m', height: 0.94, palette: palettes.stone },
];
/** The same card, resting longer each time it is remembered. */
function Returns({ width, height }: { width: number; height: number }) {
  const styles = useStyles();
  const track = Math.min(height * 0.82, 340);
  return (
    <View
      accessible
      accessibilityLabel="Each time you remember a card it rests longer: a week, two weeks, a month, three months"
      style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, width: width - 64 }}
    >
      {returns.map(({ label, height: share, palette }, index) => (
        <View key={label} style={{ flex: 1 }}>
          <Land index={index} delay={120}>
            <View style={[styles.rest, { height: track * share, backgroundColor: palette.ground }]}>
              <Icon name="check" size={20} color={palette.mark} weight="heavy" />
              <Text allowFontScaling={false} style={styles.restText}>
                {label}
              </Text>
            </View>
          </Land>
        </View>
      ))}
    </View>
  );
}

const TITLE_ROOM = 132;
const useStyles = createStyles((colors) => ({
  top: { alignItems: 'center', gap: 8, paddingTop: 8 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 },
  page: { justifyContent: 'flex-end', overflow: 'hidden' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: {
    height: TITLE_ROOM,
    paddingHorizontal: 28,
    fontFamily: fonts.poster,
    fontSize: 60,
    lineHeight: 61,
    textAlign: 'center',
    textAlignVertical: 'center',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 7,
    paddingTop: 14,
    paddingBottom: 20,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  actions: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingBottom: 6,
  },
  unavailable: { minHeight: 54, fontSize: 16, textAlign: 'center' },
  help: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  shadow: { borderRadius: 14, boxShadow: '0 14px 30px rgba(17, 17, 17, 0.28)' },
  badge: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demo: { borderRadius: 18, overflow: 'hidden', backgroundColor: colors.raised },
  demoFront: { flex: 1.2, padding: 18 },
  demoBack: { flex: 1, padding: 18 },
  demoText: { fontFamily: fonts.poster },
  rest: { borderRadius: 14, padding: 10, justifyContent: 'space-between' },
  restText: { fontFamily: fonts.answer, fontSize: 24, lineHeight: 26, color: ink },
}));
