import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import type { InsightDays } from '@recollect/contracts';
import { useStore } from '../../src/store';
import { Row, Screen, Text, s } from '../../src/ui';
import { InsightCards, InsightRange, InsightSummary } from '../../src/insight-panels';
import { personalInsights } from '../../src/personal-insights';

export default function Progress() {
  const { data } = useStore();
  const [days, setDays] = useState<InsightDays>(30);
  const insights = useMemo(() => personalInsights(data, days), [data, days]);
  return (
    <Screen title="Progress">
      <InsightRange days={days} onChange={setDays} />
      <InsightSummary insights={insights} />
      <View style={s.list}>
        <Row
          icon="people"
          title="Friends & shared decks"
          detail="Share decks and follow each other’s recall."
          onPress={() => router.push('/friends')}
        />
      </View>
      <InsightCards
        insights={insights}
        onSelect={(card) =>
          router.push({
            pathname: '/insights',
            params: { cardId: card.id, deckId: card.deckId, days: days ?? 'all' },
          })
        }
      />
      <Text style={s.caption}>
        Self-reported recall from recorded reviews, including practice. Older imported history may
        be incomplete. Your insights include reviews saved offline on this device.
      </Text>
    </Screen>
  );
}
