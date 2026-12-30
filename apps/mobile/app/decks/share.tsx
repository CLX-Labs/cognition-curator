import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import DeckSharing from '../../src/deck-sharing';
import { FormScreen } from '../../src/form';

export default function ShareDeck() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <FormScreen title="Share with a friend">
      <DeckSharing key={id} deckId={id} />
    </FormScreen>
  );
}
