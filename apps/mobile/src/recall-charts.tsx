import React from 'react';
import { StyleSheet, type ColorValue } from 'react-native';
import { Chart, Host } from '@expo/ui/swift-ui';

type Shares = { remembered: ColorValue; unsure: ColorValue; none: ColorValue };

/** Recall from 0 to 100 as a ring that fills its parent. Null is an empty ring. */
export function RecallRing({ rate, colors }: { rate: number | null; colors: Shares }) {
  return (
    <Host ignoreSafeArea="all" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Chart
        type="pie"
        showGrid={false}
        data={
          rate === null
            ? [{ x: 'None', y: 1, color: colors.none }]
            : [
                { x: 'Remembered', y: Math.max(rate, 0.01), color: colors.remembered },
                { x: 'Not sure', y: Math.max(100 - rate, 0.01), color: colors.unsure },
              ]
        }
        pieStyle={{ innerRadius: 0.76, angularInset: 1.5, cornerRadius: 8, opacity: 1 }}
      />
    </Host>
  );
}

export type RecallWeek = { label: string; remembered: number; unsure: number };

/** Responses each week, remembered under unsure, filling the height of the parent. */
export function WeekBars({ weeks, colors }: { weeks: readonly RecallWeek[]; colors: Shares }) {
  return (
    <Host ignoreSafeArea="all" style={{ flex: 1 }} pointerEvents="none">
      <Chart
        type="bar"
        data={weeks.flatMap(({ label: x, remembered, unsure }) => [
          { x, y: remembered, color: colors.remembered },
          { x, y: unsure, color: colors.unsure },
        ])}
        barStyle={{ cornerRadius: 4, ...(weeks.length < 4 ? { width: 40 } : {}) }}
      />
    </Host>
  );
}
