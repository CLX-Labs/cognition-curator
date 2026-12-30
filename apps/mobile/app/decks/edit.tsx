import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import DeckForm from '../../src/deck-form';
import { FormScreen, Section } from '../../src/form';
import { useStore } from '../../src/store';

export default function EditDeck() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deck = useStore().data.decks.find((item) => item.id === id);
  if (!deck)
    return (
      <FormScreen title="Edit deck">
        <Section
          title="This deck is unavailable"
          footer="It may have been removed on another device."
        />
      </FormScreen>
    );
  return <DeckForm key={id} deck={deck} />;
}
