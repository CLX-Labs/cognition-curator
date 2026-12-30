import React from 'react';
import { ContextMenu as NativeContextMenu, Divider, Host, RNHostView } from '@expo/ui/swift-ui';
import { MenuItems } from './controls';
import type { MenuGroup } from './header';

/** A system context menu on a long press. The child keeps its own taps. */
export function ContextMenu({
  groups,
  children,
}: {
  groups: MenuGroup[];
  children: React.ReactElement;
}) {
  return (
    <Host matchContents ignoreSafeArea="all">
      <NativeContextMenu>
        <NativeContextMenu.Trigger>
          <RNHostView matchContents>{children}</RNHostView>
        </NativeContextMenu.Trigger>
        <NativeContextMenu.Items>
          {groups
            .filter((group) => group.items.length)
            .map((group, index) => (
              <React.Fragment key={index}>
                {index > 0 && <Divider />}
                <MenuItems items={group.items} />
              </React.Fragment>
            ))}
        </NativeContextMenu.Items>
      </NativeContextMenu>
    </Host>
  );
}
