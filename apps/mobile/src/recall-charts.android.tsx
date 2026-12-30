import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CircularProgressIndicator } from '@expo/ui/jetpack-compose';
import { size } from '@expo/ui/jetpack-compose/modifiers';
import { ComposeHost } from './compose.android';
import { GrowUp } from './motion';
import type * as Base from './recall-charts';
import { Text } from './text';
import { useColors } from './theme';

/** Recall as a Material progress ring: what was unsure is its track. */
export function RecallRing({ rate, colors }: React.ComponentProps<typeof Base.RecallRing>) {
  const [room, setRoom] = useState(0);
  const thickness = Math.round(room * 0.12);
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { alignItems: 'center' }]}
      onLayout={({ nativeEvent: { layout } }) =>
        setRoom(Math.round(Math.min(layout.width, layout.height)))
      }
    >
      {room > 0 && (
        <ComposeHost style={{ width: room, height: room }}>
          <CircularProgressIndicator
            progress={(rate ?? 0) / 100}
            color={rate ? colors.remembered : 'transparent'}
            trackColor={rate === null ? colors.none : colors.unsure}
            strokeWidth={thickness}
            strokeCap="round"
            gapSize={4}
            modifiers={[size(room, room)]}
          />
        </ComposeHost>
      )}
    </View>
  );
}

/** Responses each week, remembered under unsure, filling the height of the parent. */
export function WeekBars({ weeks, colors }: React.ComponentProps<typeof Base.WeekBars>) {
  const { muted } = useColors();
  const [track, setTrack] = useState(0);
  const heightOf = (count: number) => (count ? Math.max(8, (count / highest) * track) : 4);
  const highest = Math.max(1, ...weeks.map((week) => week.remembered + week.unsure));
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <View
        style={styles.bars}
        onLayout={({ nativeEvent }) => setTrack(Math.floor(nativeEvent.layout.height))}
      >
        {track > 0 &&
          weeks.map(({ label, remembered, unsure }, index) => (
            <View key={label} style={styles.column}>
              <View style={styles.bar}>
                <GrowUp height={heightOf(remembered + unsure)} track={track} index={index}>
                  <View style={{ height: heightOf(remembered + unsure), gap: 2 }}>
                    {!remembered && !unsure && (
                      <View style={[styles.part, { flex: 1, backgroundColor: colors.none }]} />
                    )}
                    {unsure > 0 && (
                      <View
                        style={[styles.part, { flex: unsure, backgroundColor: colors.unsure }]}
                      />
                    )}
                    {remembered > 0 && (
                      <View
                        style={[
                          styles.part,
                          { flex: remembered, backgroundColor: colors.remembered },
                        ]}
                      />
                    )}
                  </View>
                </GrowUp>
              </View>
            </View>
          ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {weeks.map(({ label }) => (
          <Text
            key={label}
            allowFontScaling={false}
            numberOfLines={1}
            style={[styles.label, { color: muted }]}
          >
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flex: 1, flexDirection: 'row' },
  column: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  bar: { width: '100%', maxWidth: 40 },
  part: { width: '100%', borderRadius: 5 },
  label: { flex: 1, textAlign: 'center', fontSize: 11, lineHeight: 14, fontWeight: '500' },
});
