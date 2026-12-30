import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useReducedMotion } from './use-reduced-motion';

/**
 * The app's small movements. All of them are decoration over a state that has
 * already changed: they never hold back a touch, a save or the next screen, and
 * with Reduce Motion on everything appears in its final place.
 */
export const motion = {
  /** Between neighbours arriving together. */
  stagger: 45,
  /** Between posters landing on a shelf. */
  landing: 90,
  enter: 260,
  fill: 240,
};
export const nativeDriver = Platform.OS !== 'web';

/** Runs 0 to 1 once, on mount. */
function useEntrance({
  delay = 0,
  play = true,
  spring = false,
}: { delay?: number; play?: boolean; spring?: boolean } = {}) {
  const reduceMotion = useReducedMotion();
  const [animate] = useState(play && !reduceMotion);
  const value = useRef(new Animated.Value(animate ? 0 : 1)).current;
  useEffect(() => {
    if (!animate) return;
    const animation = spring
      ? Animated.spring(value, {
          toValue: 1,
          delay,
          speed: 13,
          bounciness: 9,
          useNativeDriver: nativeDriver,
        })
      : Animated.timing(value, {
          toValue: 1,
          delay,
          duration: motion.enter,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: nativeDriver,
        });
    animation.start();
    return () => animation.stop();
  }, []);
  return value;
}

const Arrival = createContext<number | null>(null);
/**
 * Lets `Rise` items inside play only while this group first appears. Items added
 * later, such as search results changing, are simply there.
 */
export function ArrivalGroup({ children }: { children: React.ReactNode }) {
  const [startedAt] = useState(() => Date.now());
  return <Arrival.Provider value={startedAt}>{children}</Arrival.Provider>;
}

/** Fades up into place, each `index` a beat after the last. */
export function Rise({
  index = 0,
  distance = 18,
  fade = true,
  style,
  children,
}: {
  index?: number;
  distance?: number;
  fade?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const startedAt = useContext(Arrival);
  const [play] = useState(() => startedAt === null || Date.now() - startedAt < 300);
  const value = useEntrance({ play, delay: Math.min(index, 7) * motion.stagger });
  return (
    <Animated.View
      style={[
        style,
        fade && { opacity: value },
        {
          transform: [
            { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Drops in from above and settles upright, like a poster set on a shelf. */
export function Land({
  index = 0,
  delay = 0,
  play = true,
  style,
  children,
}: {
  index?: number;
  delay?: number;
  play?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const value = useEntrance({ play, spring: true, delay: delay + index * motion.landing });
  const lean = index % 2 ? '7deg' : '-7deg';
  return (
    <Animated.View
      style={[
        style,
        {
          transformOrigin: 'bottom',
          opacity: value.interpolate({
            inputRange: [0, 0.25],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          }),
          transform: [
            {
              // Clamped, so the bounce tips the poster instead of sinking it into the shelf.
              translateY: value.interpolate({
                inputRange: [0, 1],
                outputRange: [-110, 0],
                extrapolate: 'clamp',
              }),
            },
            { rotate: value.interpolate({ inputRange: [0, 1], outputRange: [lean, '0deg'] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Follows `amount` (0 to 1), starting from `from` on mount. */
function useAmount(amount: number, from: number, delay = 0) {
  const reduceMotion = useReducedMotion();
  const [start] = useState(reduceMotion ? amount : from);
  const value = useRef(new Animated.Value(start)).current;
  const first = useRef(true);
  useEffect(() => {
    const wait = first.current ? delay : 0;
    first.current = false;
    if (reduceMotion) {
      value.setValue(amount);
      return;
    }
    const animation = Animated.timing(value, {
      toValue: amount,
      delay: wait,
      duration: motion.fill,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: nativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [amount, reduceMotion, value]);
  return value;
}

/** A bar that fills from the left. The caller sets its size and colours. */
export function FillBar({
  amount,
  from = 0,
  delay,
  color,
  style,
}: {
  amount: number;
  from?: number;
  delay?: number;
  color: string;
  style?: StyleProp<ViewStyle>;
}) {
  const value = useAmount(amount, from, delay);
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      <Animated.View
        style={{
          flex: 1,
          backgroundColor: color,
          transformOrigin: 'left',
          transform: [{ scaleX: value }],
        }}
      />
    </View>
  );
}

/** Content that grows up out of its baseline to `height`, inside a `track` of fixed height. */
export function GrowUp({
  height,
  track,
  index = 0,
  children,
}: {
  height: number;
  track: number;
  index?: number;
  children: React.ReactNode;
}) {
  const value = useAmount(height / track, 0, index * motion.stagger);
  return (
    <View style={{ height: track, width: '100%', overflow: 'hidden', borderRadius: 4 }}>
      <Animated.View
        style={{
          height: track,
          transform: [
            { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [track, 0] }) },
          ],
        }}
      >
        {children}
      </Animated.View>
    </View>
  );
}

/** Shows its child while `when` is true, with a small pop when that changes. */
export function PopWhen({ when, children }: { when: boolean; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  const value = useRef(new Animated.Value(1)).current;
  const previous = useRef(when);
  useEffect(() => {
    const appeared = when && !previous.current;
    previous.current = when;
    if (!appeared || reduceMotion) {
      value.setValue(1);
      return;
    }
    value.setValue(0.4);
    const animation = Animated.spring(value, {
      toValue: 1,
      speed: 28,
      bounciness: 12,
      useNativeDriver: nativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [when, reduceMotion, value]);
  return when ? (
    <Animated.View style={{ transform: [{ scale: value }] }}>{children}</Animated.View>
  ) : null;
}

/** A small settle when something becomes current, such as a tab. */
export function Settle({ active, children }: { active: boolean; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  const value = useRef(new Animated.Value(1)).current;
  const previous = useRef(active);
  useEffect(() => {
    const became = active && !previous.current;
    previous.current = active;
    if (!became || reduceMotion) return;
    value.setValue(0.78);
    const animation = Animated.spring(value, {
      toValue: 1,
      speed: 26,
      bounciness: 12,
      useNativeDriver: nativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [active, reduceMotion, value]);
  return <Animated.View style={{ transform: [{ scale: value }] }}>{children}</Animated.View>;
}

/** Slides its child sideways when `on` changes, for a switch knob. */
export function Shift({
  on,
  distance,
  children,
}: {
  on: boolean;
  distance: number;
  children: React.ReactNode;
}) {
  const value = useAmount(on ? 1 : 0, on ? 1 : 0);
  return (
    <Animated.View
      style={{
        transform: [
          { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [0, distance] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Covers its parent in a colour, then lifts away. It never takes touches. */
export function Curtain({ color, height }: { color: string; height: number }) {
  const value = useEntrance();
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height,
        backgroundColor: color,
        transform: [
          { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, -height] }) },
        ],
      }}
    />
  );
}

/** Counts to `value` in a few quick ticks. Returns the number to show now. */
export function useCountUp(value: number, duration = 420, from = 0) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(reduceMotion ? value : from);
  const current = useRef(shown);
  useEffect(() => {
    const show = (next: number) => {
      current.current = next;
      setShown(next);
    };
    const start = current.current;
    const steps = Math.min(14, Math.abs(value - start));
    if (reduceMotion || steps < 1) {
      show(value);
      return;
    }
    let step = 0;
    const timer = setInterval(() => {
      step++;
      show(step >= steps ? value : Math.round(start + ((value - start) * step) / steps));
      if (step >= steps) clearInterval(timer);
    }, duration / steps);
    return () => clearInterval(timer);
  }, [value, duration, reduceMotion]);
  return shown;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
/** A pressable that gives slightly under the finger. With Reduce Motion it dims instead. */
export function PressScale({
  to = 0.97,
  style,
  onPressIn,
  onPressOut,
  ...props
}: Omit<PressableProps, 'style'> & { to?: number; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReducedMotion();
  const value = useRef(new Animated.Value(0)).current;
  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event) => {
        if (reduceMotion) value.setValue(1);
        else
          Animated.timing(value, {
            toValue: 1,
            duration: 80,
            useNativeDriver: nativeDriver,
          }).start();
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (reduceMotion) value.setValue(0);
        else
          Animated.spring(value, {
            toValue: 0,
            speed: 32,
            bounciness: 7,
            useNativeDriver: nativeDriver,
          }).start();
        onPressOut?.(event);
      }}
      style={[
        style,
        reduceMotion
          ? !props.disabled && {
              opacity: value.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7] }),
            }
          : {
              transform: [
                { scale: value.interpolate({ inputRange: [0, 1], outputRange: [1, to] }) },
              ],
            },
      ]}
    />
  );
}
