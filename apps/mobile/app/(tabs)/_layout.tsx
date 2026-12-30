import React from 'react';
import { dueCards } from '../../src/repository';
import { useStore } from '../../src/store';
import { TabBar } from '../../src/tab-bar';

export default function TabLayout() {
  const { data } = useStore();
  return <TabBar due={dueCards(data).length} />;
}
