import React from 'react';
import { StyleSheet, type ColorValue } from 'react-native';
import { Chart, Host } from '@expo/ui/swift-ui';
import { animation, Animation } from '@expo/ui/swift-ui/modifiers';
import { useReducedMotion } from './use-reduced-motion';

type Shares = { remembered: ColorValue; unsure: ColorValue; none: ColorValue };

/** Moves a chart to new figures when `value` changes. The chart itself only follows their number. */
function useChartMotion(value: number) {
  const reduceMotion = useReducedMotion();
  return {
    animate: false,
    modifiers: reduceMotion ? [] : [animation(Animation.smooth({ duration: 0.5 }), value)],
  };
}

/** Recall from 0 to 100 as a ring that fills its parent. Null is an empty ring. */
export function RecallRing({ rate, colors }: { rate: number | null; colors: Shares }) {
  const moving = useChartMotion(rate ?? -1);
  return (
    <Host ignoreSafeArea="all" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Chart
        {...moving}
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
  // One number that differs whenever a bar does.
  const moving = useChartMotion(
    weeks.reduce((sum, week) => (sum * 31 + week.remembered * 7 + week.unsure + 1) % 1e9, 0),
  );
  return (
    <Host ignoreSafeArea="all" style={{ flex: 1 }} pointerEvents="none">
      <Chart
        {...moving}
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
