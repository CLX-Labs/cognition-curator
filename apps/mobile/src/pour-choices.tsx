import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { GlassContainer, GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { Text } from './text';
import { systemColors as colors } from './theme';
import { useReducedMotion } from './use-reduced-motion';

const glass = isLiquidGlassAvailable();
const Glass = Animated.createAnimatedComponent(GlassView);
const HEIGHT = 44;
/** Open drops, narrower only where the row is short of room, and the space between them. */
const DROP = 44;
const GAP = 6;
/** Glass closer than this flows together. Under `GAP`, so the drops part as they settle. */
const REACH = 5;
const PILL_PADDING = 15;

export type PourOption<Value> = {
  value: Value;
  /** On an open drop. */
  title: string;
  /** On the closed pill, which has room for words. */
  long: string;
  /** Spoken name. */
  label: string;
};

/**
 * One choice from a short set, resting as a glass pill that names the current one.
 * A tap pours it into a drop per choice; choosing gathers them again. Fills the
 * width its row leaves, so opening moves nothing around it.
 */
export function PourChoices<Value extends string | number | null>({
  options,
  selected,
  onSelect,
  label,
  align = 'leading',
}: {
  options: readonly PourOption<Value>[];
  selected: Value;
  onSelect(value: Value): void;
  label: string;
  /** The edge the pill rests on. */
  align?: 'leading' | 'trailing';
}) {
  const [open, setOpen] = useState(false);
  // The drop that was current when they poured. It keeps its colour while they gather.
  const [poured, setPoured] = useState(selected);
  const [room, setRoom] = useState(0);
  const reduceMotion = useReducedMotion();
  const pour = useSharedValue(0);
  const close = useCallback(() => setOpen(false), []);
  useFocusEffect(useCallback(() => close, [close]));
  useEffect(() => {
    const to = open ? 1 : 0;
    pour.value = reduceMotion ? to : withSpring(to, { duration: 540, dampingRatio: 0.76 });
  }, [open, reduceMotion, pour]);

  const press = (value: Value) => {
    void Haptics.selectionAsync().catch(() => undefined);
    if (!open) setPoured(value);
    setOpen(!open);
    if (open && value !== selected) onSelect(value);
  };
  const drops = room > 0 && (
    <>
      {options.map((option, index) => (
        <Drop
          key={String(option.value)}
          option={option}
          slot={{ index, count: options.length, room, trailing: align === 'trailing' }}
          pour={pour}
          open={open}
          current={option.value === selected}
          tinted={option.value === poured}
          label={label}
          onPress={() => press(option.value)}
        />
      ))}
    </>
  );
  return (
    <View
      style={styles.row}
      onAccessibilityEscape={close}
      onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)}
    >
      {open && (
        // A tap anywhere else puts it away.
        <Pressable accessible={false} style={styles.elsewhere} onPressIn={close} />
      )}
      {glass ? (
        <GlassContainer spacing={REACH} style={styles.drops}>
          {drops}
        </GlassContainer>
      ) : (
        <View style={styles.drops}>{drops}</View>
      )}
    </View>
  );
}

/** One choice. Closed, the current one is the pill and the others rest inside it. */
function Drop<Value>({
  option,
  slot: { index, count, room, trailing },
  pour,
  open,
  current,
  tinted,
  label,
  onPress,
}: {
  option: PourOption<Value>;
  slot: { index: number; count: number; room: number; trailing: boolean };
  /** 0 is the pill, 1 the open drops. */
  pour: SharedValue<number>;
  open: boolean;
  current: boolean;
  tinted: boolean;
  label: string;
  onPress(): void;
}) {
  const [words, setWords] = useState(60);
  const drop = Math.min(DROP, (room - GAP * (count - 1)) / count);
  const pill = words + PILL_PADDING * 2;
  const width = current ? pill : drop;
  // From the edge the pill rests on.
  const rest = current ? 0 : PILL_PADDING;
  const out = (trailing ? count - 1 - index : index) * (drop + GAP);

  const shape = useAnimatedStyle(() => {
    const height = interpolate(pour.value, [0, 1], [HEIGHT, drop]);
    const inset = interpolate(pour.value, [0, 1], [rest, out]);
    return {
      width: interpolate(pour.value, [0, 1], [width, drop]),
      // Round when open, also where the drops had to shrink.
      height,
      top: (HEIGHT - height) / 2,
      ...(trailing ? { right: inset } : { left: inset }),
    };
  });
  const long = useAnimatedStyle(() => ({
    opacity: current ? interpolate(pour.value, [0, 0.5], [1, 0], 'clamp') : 0,
  }));
  const short = useAnimatedStyle(() => ({
    opacity: interpolate(pour.value, [0.5, 1], [0, 1], 'clamp'),
  }));
  const fill = useAnimatedStyle(() => ({
    opacity: tinted ? interpolate(pour.value, [0.3, 0.9], [0, 1], 'clamp') : 0,
  }));

  const hidden = !open && !current;
  const content = (
    <Pressable
      accessible={!hidden}
      accessibilityRole="button"
      accessibilityLabel={hidden ? undefined : open ? option.label : label}
      accessibilityValue={open || hidden ? undefined : { text: option.label }}
      accessibilityHint={open ? undefined : 'Shows the choices'}
      accessibilityState={open ? { selected: current } : { expanded: false }}
      disabled={hidden}
      hitSlop={(HEIGHT - drop) / 2}
      onPress={onPress}
      style={styles.face}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.fill, fill]} />
      {/* Laid out at its own width, whatever the drop's is now. */}
      <Animated.View style={[styles.words, long]}>
        <View
          style={styles.pill}
          onLayout={({ nativeEvent }) => setWords(Math.ceil(nativeEvent.layout.width))}
        >
          <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.text}>
            {option.long}
          </Text>
          <SymbolView
            name="chevron.down"
            size={11}
            tintColor={colors.muted}
            weight="semibold"
            style={styles.chevron}
          />
        </View>
      </Animated.View>
      <Animated.View style={short}>
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.15}
          style={[styles.text, tinted && { color: colors.onFill }]}
        >
          {option.title}
        </Text>
      </Animated.View>
    </Pressable>
  );
  // The current drop lies over the others while they are inside it.
  const style = [styles.drop, { zIndex: current ? 1 : 0 }, shape];
  return glass ? (
    <Glass isInteractive={!hidden} accessibilityElementsHidden={hidden} style={style}>
      {content}
    </Glass>
  ) : (
    <Animated.View accessibilityElementsHidden={hidden} style={[style, styles.solid]}>
      {content}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Above the content after it, for the catch-all behind the open drops.
  row: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: HEIGHT, zIndex: 1 },
  drops: { height: HEIGHT, alignSelf: 'stretch' },
  elsewhere: { position: 'absolute', top: -1000, bottom: -2000, left: -1000, right: -1000 },
  drop: { position: 'absolute', borderRadius: HEIGHT / 2 },
  solid: { backgroundColor: colors.surface },
  face: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fill: { backgroundColor: colors.accentFill, borderRadius: HEIGHT / 2 },
  words: {
    position: 'absolute',
    left: '50%',
    width: 200,
    marginLeft: -100,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chevron: { width: 11, height: 11 },
  text: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
});
