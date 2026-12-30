import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import type { InsightDays } from '@recollect/contracts';
import { explainInsights, InsightRange, InsightSummary } from '../../../src/insight-panels';
import { personalInsights } from '../../../src/personal-insights';
import { useStore } from '../../../src/store';
import { Button, Screen } from '../../../src/ui';

export default function Progress() {
  const { data } = useStore();
  const [days, setDays] = useState<InsightDays>(30);
  const insights = useMemo(() => personalInsights(data, days), [data, days]);
  return (
    <Screen
      fixed
      large
      title="Progress"
      right={[
        { label: 'About these numbers', icon: 'info', onPress: explainInsights },
        { label: 'Friends', icon: 'people', onPress: () => router.push('/friends') },
      ]}
    >
      <InsightRange days={days} onChange={setDays} />
      <View style={{ flex: 1, paddingVertical: 14 }}>
        <InsightSummary insights={insights} fill />
      </View>
      {insights.cards.length > 0 && (
        <View style={{ paddingBottom: 14 }}>
          <Button
            title="Card by card"
            icon="today"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/insights', params: { view: 'cards', days: days ?? 'all' } })
            }
          />
        </View>
      )}
    </Screen>
  );
}
