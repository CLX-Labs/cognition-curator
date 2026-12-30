import { useState } from 'react';
import { useNavigation } from 'expo-router';
import { sheetRoutes } from './sheet-routes';

/** Whether this page is a sheet, or was opened from one. Those have no back button. */
export function useInSheet() {
  const navigation = useNavigation();
  const [inSheet] = useState(() => {
    const state = navigation.getState();
    return !!state?.routes.slice(0, state.index + 1).some(({ name }) => name in sheetRoutes);
  });
  return inSheet;
}
