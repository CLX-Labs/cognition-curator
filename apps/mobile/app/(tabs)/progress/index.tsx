import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import type { InsightDays } from '@recollect/contracts';
import { explainInsights, InsightRange, InsightSummary } from '../../../src/insight-panels';
import { personalInsights } from '../../../src/personal-insights';
import { useStore } from '../../../src/store';
import { Button, Screen, Text, fonts } from '../../../src/ui';

// On iOS the page draws its own large title, so the range can sit beside it.
const ownTitle = Platform.OS === 'ios';

export default function Progress() {
  const { data } = useStore();
  const [days, setDays] = useState<InsightDays>(30);
  const insights = useMemo(() => personalInsights(data, days), [data, days]);
  return (
    <Screen
      fixed
      large={!ownTitle}
      title={ownTitle ? undefined : 'Progress'}
      name="Progress"
      right={[
        { label: 'About these numbers', icon: 'info', onPress: explainInsights },
        { label: 'Friends', icon: 'people', onPress: () => router.push('/friends') },
      ]}
    >
      {ownTitle ? (
        <View style={styles.head}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            style={styles.title}
          >
            Progress
          </Text>
          <InsightRange days={days} onChange={setDays} align="trailing" />
        </View>
      ) : (
        <InsightRange days={days} onChange={setDays} />
      )}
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

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 52, zIndex: 1 },
  // Type and place of the navigation bar's large title on the other tabs; see header.tsx.
  title: { marginLeft: -4, fontFamily: fonts.display, fontSize: 31, lineHeight: 38 },
});
