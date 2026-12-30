import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import DeckForm from '../../src/deck-form';

export default function NewDeck() {
  const { categoryId } = useLocalSearchParams<{ categoryId?: string }>();
  return <DeckForm categoryId={categoryId} />;
}
