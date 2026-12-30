import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { colors } from './brand';
import { Icon, type IconName } from './icon';
import { Settle } from './motion';
import ReviewDock from './review-dock';
import { s, Text } from './ui';

export const tabs: { name: string; icon: IconName; label: string; dock?: boolean }[] = [
  { name: 'index', icon: 'today', label: 'Today', dock: true },
  { name: 'decks', icon: 'library', label: 'Library', dock: true },
  { name: 'generate', icon: 'plus', label: 'Create' },
  { name: 'progress', icon: 'progress', label: 'Progress' },
];

export default function BottomNavigation({ state, navigation }: BottomTabBarProps) {
  const current = tabs.find((tab) => tab.name === state.routes[state.index]?.name);
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.bar}>
      {current?.dock && (
        <View style={{ paddingHorizontal: 10, paddingTop: 6 }}>
          <ReviewDock />
        </View>
      )}
      <View style={styles.row}>
        {state.routes.map((route, index) => {
          const tab = tabs.find((tab) => tab.name === route.name);
          if (!tab) return null;
          const active = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.label}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!active && !event.defaultPrevented) navigation.navigate(route.name);
              }}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [styles.tab, pressed && s.pressed]}
            >
              <Settle active={active}>
                <Icon name={tab.icon} size={25} color={active ? colors.ink : colors.muted} />
              </Settle>
              <Text
                maxFontSizeMultiplier={1.4}
                numberOfLines={1}
                style={[styles.label, active && { color: colors.ink, fontWeight: '700' }]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.background },
  row: {
    flexDirection: 'row',
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 10,
    paddingTop: 7,
  },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 50, paddingVertical: 2 },
  label: { fontSize: 12.5, lineHeight: 16, fontWeight: '500', color: colors.muted },
});
