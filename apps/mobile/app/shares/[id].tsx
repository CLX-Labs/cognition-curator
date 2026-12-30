import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { SharedDeckPreview } from '../../src/deck-sharing';
import { FormScreen } from '../../src/form';

export default function SharedDeck() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <FormScreen title="Shared deck">
      <SharedDeckPreview
        key={id}
        shareId={id}
        close={() => (router.canGoBack() ? router.back() : router.replace('/friends'))}
      />
    </FormScreen>
  );
}
