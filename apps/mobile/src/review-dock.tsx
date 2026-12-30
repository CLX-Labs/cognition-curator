import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors } from './brand';
import { plural, reviewMinutes } from './forecast';
import { Icon } from './icon';
import { Rise } from './motion';
import { dueCards } from './repository';
import { useStore } from './store';
import { Button, Text } from './ui';

/** Everything due, one tap away. Hidden when nothing is waiting. */
export default function ReviewDock() {
  const { data } = useStore();
  const due = dueCards(data);
  if (!due.length) return null;
  const decks = new Set(due.map((card) => card.deckId)).size;
  return (
    <Rise distance={14} style={styles.dock}>
      <Icon name="today" size={26} color={colors.onInk} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{plural(due.length, 'card')} due</Text>
        <Text style={styles.detail}>
          {plural(decks, 'deck')}, about {reviewMinutes(due.length)} min
        </Text>
      </View>
      <Button
        title="Review"
        variant="inverse"
        size="compact"
        onPress={() => router.push('/review')}
      />
    </Rise>
  );
}

const styles = StyleSheet.create({
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    maxWidth: 740,
    minHeight: 66,
    alignSelf: 'center',
    paddingVertical: 9,
    paddingLeft: 13,
    paddingRight: 10,
    borderRadius: 16,
    backgroundColor: colors.ink,
  },
  title: { fontSize: 17, lineHeight: 21, fontWeight: '700', color: colors.onInk },
  detail: { fontSize: 14.5, lineHeight: 19, color: colors.onInkMuted },
});
