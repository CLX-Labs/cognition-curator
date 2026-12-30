import React from 'react';
import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { dueCards } from '../../src/repository';
import { symbols } from '../../src/icon';
import { useStore } from '../../src/store';
import { useColors } from '../../src/theme';

/** The system tab bar. Today carries what is due. */
export default function TabLayout() {
  const colors = useColors();
  const { data } = useStore();
  const due = dueCards(data).length;
  return (
    <NativeTabs
      tintColor={colors.accent}
      iconColor={{ default: colors.ink, selected: colors.accent }}
      minimizeBehavior="onScrollDown"
      backBehavior="none"
    >
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Icon sf={symbols.today.ios} md={symbols.today.android} />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        {!!due && <NativeTabs.Trigger.Badge>{String(due)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="decks">
        <NativeTabs.Trigger.Icon sf={symbols.library.ios} md={symbols.library.android} />
        <NativeTabs.Trigger.Label>Library</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="generate">
        <NativeTabs.Trigger.Icon sf={symbols.plus.ios} md={symbols.plus.android} />
        <NativeTabs.Trigger.Label>Create</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="progress">
        <NativeTabs.Trigger.Icon sf={symbols.progress.ios} md={symbols.progress.android} />
        <NativeTabs.Trigger.Label>Progress</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
