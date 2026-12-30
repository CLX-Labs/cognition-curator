import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import DeckMarketplace from '../../src/deck-marketplace';
import { FormScreen } from '../../src/form';

export default function PublishDeck() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <FormScreen title="Marketplace">
      <DeckMarketplace key={id} deckId={id} />
    </FormScreen>
  );
}
