import React from 'react';
import DeckForm from '../../src/deck-form';
import { Back, Screen } from '../../src/ui';
import { useLocalSearchParams } from 'expo-router';
export default function NewDeck() {
  const { categoryId } = useLocalSearchParams<{ categoryId?: string }>();
  return (
    <Screen
      title="New deck"
      subtitle="Give it a name and a cover. Cards come next."
      leading={<Back label="Back" />}
    >
      <DeckForm categoryId={categoryId} />
    </Screen>
  );
}
