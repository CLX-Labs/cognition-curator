import React, { useState } from 'react';
import { View, type ColorValue } from 'react-native';

import { DeckCover, type CoverDeck } from './deck-cover';
import { FillBar, Land, motion } from './motion';
import { Text } from './text';
import { useColors } from './theme';

const POSTERS = 5;
const GAP = 12;

/** How long a shelf takes to fill, for counts that tick alongside it. */
export const landingTime = (decks: number) => 260 + Math.min(decks, POSTERS) * motion.landing;

/** Decks returning to the shelf. The app's one closing gesture, at any size. */
export default function LandingShelf({
  decks,
  color,
  play = true,
  largest = 156,
}: {
  decks: { deck: CoverDeck }[];
  /** The shelf. */
  color?: ColorValue;
  play?: boolean;
  largest?: number;
}) {
  const colors = useColors();
  const shelf = color ?? colors.ink;
  const [room, setRoom] = useState(350);
  const shown = decks.slice(0, POSTERS);
  const width = Math.min(
    largest,
    Math.floor((room - GAP * (shown.length + 1)) / Math.max(1, shown.length)),
  );
  return (
    <View onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'center',
          gap: GAP,
          paddingHorizontal: GAP,
        }}
      >
        {shown.map(({ deck }, index) => (
          <Land key={deck.id} index={index} delay={90} play={play}>
            <DeckCover deck={deck} width={width} />
          </Land>
        ))}
      </View>
      <FillBar
        amount={1}
        from={play ? 0 : 1}
        color={shelf}
        style={{ height: 6, borderRadius: 3 }}
      />
      {decks.length > POSTERS && (
        <Text
          style={{
            paddingHorizontal: GAP,
            paddingTop: 4,
            fontSize: 14.5,
            lineHeight: 19,
            color: shelf,
          }}
        >
          +{decks.length - POSTERS}
        </Text>
      )}
    </View>
  );
}
