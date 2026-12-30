import React, { useRef, useState } from 'react';
import { Animated, StyleSheet, View, useWindowDimensions } from 'react-native';
import { gutter } from './brand';
import { DeckCover, type CoverDeck } from './deck-cover';
import { Icon, type IconName } from './icon';
import { nativeDriver, PressScale } from './motion';
import { Text } from './text';
import { useReducedMotion } from './use-reduced-motion';
import { createStyles, useColors } from './theme';

/** What a deck's corner says: how many cards wait, or a state. Nothing when it can rest. */
export type CoverMark = { count: number } | { icon: IconName };

function Mark({ mark, size }: { mark: CoverMark; size: number }) {
  const colors = useColors();
  const styles = useStyles();
  const counted = 'count' in mark;
  return (
    <View
      style={[
        styles.mark,
        {
          top: -size * 0.3,
          right: -size * 0.24,
          minWidth: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: counted ? colors.ink : colors.surface,
        },
      ]}
    >
      {counted ? (
        <Text allowFontScaling={false} style={[styles.markText, { fontSize: size * 0.5 }]}>
          {mark.count}
        </Text>
      ) : (
        <Icon name={mark.icon} size={size * 0.46} color={colors.muted} />
      )}
    </View>
  );
}

/** A deck standing on the shelf. The cover names it, so there is no caption. */
export function ShelfDeck({
  deck,
  width,
  height,
  mark,
  label,
  onPress,
  onLongPress,
}: {
  deck: CoverDeck;
  width: number;
  height?: number;
  mark?: CoverMark;
  label: string;
  onPress(): void;
  onLongPress?(): void;
}) {
  const styles = useStyles();
  return (
    <PressScale
      to={0.95}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.shadow, { width }]}
    >
      <DeckCover deck={deck} width={width} height={height} />
      {mark && <Mark mark={mark} size={Math.max(28, Math.min(48, width * 0.2))} />}
    </PressScale>
  );
}

/** Covers in equal columns. */
export function CoverGrid<Item extends { id: string }>({
  items,
  render,
}: {
  items: readonly Item[];
  render(item: Item, width: number, index: number): React.ReactNode;
}) {
  const window = useWindowDimensions();
  const [room, setRoom] = useState(Math.min(760, window.width) - gutter * 2);
  const columns = Math.max(2, Math.floor((room + GRID_GAP) / (150 + GRID_GAP)));
  const width = Math.floor((room - GRID_GAP * (columns - 1)) / columns);
  return (
    <View
      onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP }}
    >
      {items.map((item, index) => render(item, width, index))}
    </View>
  );
}
const GRID_GAP = 18;

/**
 * One big cover at a time, with its neighbours leaning in from the sides. The
 * covers take the height they are given, so the page around them never scrolls.
 */
export function CoverCarousel<Item extends { id: string }>({
  items,
  render,
}: {
  items: readonly Item[];
  render(item: Item, size: { width: number; height: number }): React.ReactNode;
}) {
  const window = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const offset = useRef(new Animated.Value(0)).current;
  const [room, setRoom] = useState<{ width: number; height: number } | null>(null);
  const height = room ? Math.min(460, room.height - ROOM_FOR_MARK * 2) : 0;
  const width = Math.round(Math.min(height / 1.3, (room?.width ?? window.width) * 0.72, 330));
  const step = width + CAROUSEL_GAP;
  return (
    <View
      style={{ flex: 1, marginHorizontal: -gutter }}
      onLayout={({ nativeEvent: { layout } }) =>
        setRoom({ width: layout.width, height: layout.height })
      }
    >
      {room && height > 60 && (
        <Animated.ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={step}
          scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: offset } } }], {
            useNativeDriver: nativeDriver,
          })}
          contentContainerStyle={{
            alignItems: 'center',
            gap: CAROUSEL_GAP,
            paddingHorizontal: (room.width - width) / 2,
          }}
        >
          {items.map((item, index) => {
            const inputRange = [index - 1, index, index + 1].map((at) => at * step);
            const follow = (outputRange: number[] | string[]) =>
              offset.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
            return (
              <Animated.View
                key={item.id}
                style={
                  !reduceMotion && {
                    transform: [
                      { rotate: follow(['5deg', '0deg', '-5deg']) as unknown as string },
                      { scale: follow([0.86, 1, 0.86]) },
                    ],
                  }
                }
              >
                {render(item, { width, height: Math.min(height, Math.round(width * 1.36)) })}
              </Animated.View>
            );
          })}
        </Animated.ScrollView>
      )}
    </View>
  );
}
const CAROUSEL_GAP = 6;
const ROOM_FOR_MARK = 18;

const useStyles = createStyles((colors) => ({
  shadow: { boxShadow: '0 10px 24px rgba(17, 17, 17, 0.16)', borderRadius: 10 },
  mark: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
    borderWidth: 3,
    borderColor: colors.background,
  },
  markText: { fontWeight: '800', color: colors.onInk, fontVariant: ['tabular-nums'] },
}));
