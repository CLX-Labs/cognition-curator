import React from 'react';
import { StyleSheet, View } from 'react-native';

import { plural, type ForecastDay } from './forecast';
import { GrowUp } from './motion';
import { Text } from './text';
import { createStyles, useColors } from './theme';

const TRACK = 34;

/** Cards coming due over the next seven days, as bars. Today is filled. */
export function WeekStrip({ days }: { days: ForecastDay[] }) {
  const colors = useColors();
  const styles = useStyles();
  const highest = Math.max(1, ...days.map((day) => day.count));
  return (
    <View style={styles.row}>
      {days.map(({ date, count }, index) => (
        <View
          key={date.getTime()}
          accessible
          accessibilityLabel={
            (index ? date.toLocaleDateString(undefined, { weekday: 'long' }) : 'Today') +
            ', ' +
            plural(count, 'card') +
            ' due'
          }
          style={styles.day}
        >
          <Text allowFontScaling={false} style={[styles.count, !count && { opacity: 0 }]}>
            {count}
          </Text>
          <GrowUp
            height={count ? Math.max(8, (count / highest) * TRACK) : 4}
            track={TRACK}
            index={index}
          >
            <View
              style={{
                flex: 1,
                borderRadius: 5,
                backgroundColor: !count ? colors.surfaceStrong : index ? colors.bar : colors.ink,
              }}
            />
          </GrowUp>
          <Text allowFontScaling={false} style={[styles.name, !index && styles.today]}>
            {date.toLocaleDateString(undefined, { weekday: 'narrow' })}
          </Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  row: { flexDirection: 'row', gap: 8 },
  day: { flex: 1, alignItems: 'center', gap: 3 },
  count: { fontSize: 13, lineHeight: 16, fontWeight: '700' },
  name: { fontSize: 13, lineHeight: 16, fontWeight: '500', color: colors.muted },
  today: { color: colors.ink, fontWeight: '800' },
}));
