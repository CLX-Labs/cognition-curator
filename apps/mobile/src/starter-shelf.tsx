import React from 'react';
import { router } from 'expo-router';
import { Rise } from './motion';
import { Shelf, ShelfDeck } from './shelf';
import { starterTopics } from './starter-topics';

/** Ready-to-start subjects for an empty library. Each opens Create with its topic. */
export default function StarterShelf({ width }: { width: number }) {
  const large = width > 180;
  return (
    <Shelf gap={large ? 14 : 13} snap={large ? width + 14 : undefined}>
      {starterTopics.map(({ topic, color }, index) => (
        <Rise key={topic} index={index}>
          <ShelfDeck
            deck={{ id: topic, name: topic, color }}
            width={width}
            height={Math.round(width * (large ? 1.28 : 1.4))}
            status={{ strong: large ? 'Start this deck' : 'Start', text: '' }}
            label={'Start a deck about ' + topic}
            onPress={() => router.navigate({ pathname: '/generate', params: { topic } })}
          />
        </Rise>
      ))}
    </Shelf>
  );
}
