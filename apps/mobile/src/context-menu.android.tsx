import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Box, DropdownMenu } from '@expo/ui/jetpack-compose';
import { size } from '@expo/ui/jetpack-compose/modifiers';
import { ComposeHost, MenuContents } from './compose.android';
import type { ContextMenu as ContextMenuComponent } from './context-menu';
import { useColors } from './theme';

/** Long enough for the menu to fade before its surface goes. */
const CLOSING = 220;

/** A drop-down menu on a long press. The child reports it through its `onLongPress`. */
export function ContextMenu({
  groups,
  children,
}: React.ComponentProps<typeof ContextMenuComponent>) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  // Only the cover being held has a Compose surface, not every cover in the library.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (open || !mounted) return;
    const timer = setTimeout(() => setMounted(false), CLOSING);
    return () => clearTimeout(timer);
  }, [open, mounted]);
  const child = children as React.ReactElement<{ onLongPress?(): void }>;
  return (
    <View>
      {React.cloneElement(child, {
        onLongPress: () => {
          void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press).catch(
            () => undefined,
          );
          setMounted(true);
          setOpen(true);
        },
      })}
      {mounted && (
        <ComposeHost pointerEvents="none" style={styles.anchor}>
          <DropdownMenu
            expanded={open}
            onDismissRequest={() => setOpen(false)}
            color={colors.raised}
          >
            <DropdownMenu.Trigger>
              <Box modifiers={[size(24, 24)]} />
            </DropdownMenu.Trigger>
            <DropdownMenu.Items>
              <MenuContents groups={groups} onClose={() => setOpen(false)} />
            </DropdownMenu.Items>
          </DropdownMenu>
        </ComposeHost>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // The menu hangs from the middle of the cover, which stays in sight above it.
  anchor: { position: 'absolute', left: 16, top: '45%', width: 24, height: 24 },
});
