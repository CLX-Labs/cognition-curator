import React from 'react';
import { router } from 'expo-router';
import { CoverCarousel, ShelfDeck } from './shelf';
import { starterTopics } from './starter-topics';

const starters = starterTopics.map((starter) => ({ id: starter.topic, ...starter }));

/** Ready-to-start subjects for an empty library. Each opens Create with its topic. */
export default function StarterCarousel() {
  return (
    <CoverCarousel
      items={starters}
      render={({ topic, color }, size) => (
        <ShelfDeck
          deck={{ id: topic, name: topic, color }}
          {...size}
          mark={{ icon: 'plus' }}
          label={'Start a deck about ' + topic}
          onPress={() => router.navigate({ pathname: '/generate', params: { topic } })}
        />
      )}
    />
  );
}
