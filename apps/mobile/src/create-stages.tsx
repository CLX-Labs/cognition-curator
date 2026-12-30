import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { fonts, radius } from './brand';
import { coverFor, type CoverSource } from './covers';
import { CoverArt } from './deck-cover';
import { nativeDriver } from './motion';
import { Text } from './ui';
import { useReducedMotion } from './use-reduced-motion';

/** The page of a stage: one picture, one line, and the actions below it. */
export function Stage({
  art,
  title,
  detail,
  color,
  children,
}: {
  art: React.ReactNode;
  title: string;
  detail?: string;
  color?: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.center}>
        {art}
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.3}
          style={[styles.title, color ? { color } : null]}
        >
          {title}
        </Text>
        {!!detail && (
          <Text style={[styles.detail, color ? { color, opacity: 0.85 } : null]}>{detail}</Text>
        )}
      </View>
      {children && <View style={styles.actions}>{children}</View>}
    </View>
  );
}

const CARDS = 4;
/** Cards being dealt, one after another, while suggestions are written. */
export function DealingCards({ deck, moving }: { deck: CoverSource; moving: boolean }) {
  const reduceMotion = useReducedMotion();
  const turn = useRef(new Animated.Value(0)).current;
  const play = moving && !reduceMotion;
  useEffect(() => {
    if (!play) return;
    const loop = Animated.loop(
      Animated.timing(turn, {
        toValue: CARDS,
        duration: CARDS * 620,
        easing: Easing.linear,
        useNativeDriver: nativeDriver,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [play, turn]);
  const cover = coverFor(deck);
  return (
    <View style={styles.pile}>
      {Array.from({ length: CARDS }, (_, index) => {
        const lean = (index - (CARDS - 1) / 2) * 7;
        const at = [index, index + 0.35, index + 0.8, index + 1];
        return (
          <Animated.View
            key={index}
            style={[
              styles.blank,
              {
                backgroundColor: index % 2 ? cover.palette.ground : cover.palette.deep,
                zIndex: index,
                transform: [
                  { rotate: lean + 'deg' },
                  {
                    translateY: turn.interpolate({
                      inputRange: at,
                      outputRange: [0, -46, 0, 0],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          >
            <CoverArt cover={cover} width={92} />
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  title: { fontFamily: fonts.poster, fontSize: 44, lineHeight: 46, textAlign: 'center' },
  detail: { fontSize: 17, lineHeight: 23, textAlign: 'center' },
  actions: { gap: 10, paddingBottom: 14 },
  pile: { width: 260, height: 240, alignItems: 'center', justifyContent: 'center' },
  blank: {
    position: 'absolute',
    width: 128,
    height: 168,
    borderRadius: radius.cover,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 14,
    boxShadow: '0 6px 18px rgba(17, 17, 17, 0.22)',
    transformOrigin: 'bottom',
  },
});
