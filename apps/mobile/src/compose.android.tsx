import React, { useState } from 'react';
import { useColorScheme, type ColorValue } from 'react-native';
import {
  DropdownMenuItem,
  HorizontalDivider,
  Host,
  Icon as NativeIcon,
  Spacer,
  Text as NativeText,
} from '@expo/ui/jetpack-compose';
import { size } from '@expo/ui/jetpack-compose/modifiers';
import { tokens } from './brand';
import type { MenuItem } from './controls';
import type { MenuGroup } from './header';
import { drawables } from './material-symbols';
import { symbols, type IconName } from './symbols';
import { useColors } from './theme';

/** What the Android control files share: Compose in the app's colours. */

/**
 * A Compose surface. Everything Material works out by itself comes from the app's
 * blue, so neither the default purple nor the wallpaper reaches a control.
 */
export function ComposeHost(props: Omit<React.ComponentProps<typeof Host>, 'seedColor'>) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return <Host colorScheme={scheme} {...props} seedColor={tokens.accentFill[0]} />;
}

/** A symbol inside Compose. Without a colour it takes that of its control. */
export function Symbol({
  name,
  size: side = 24,
  color,
}: {
  name: IconName | keyof typeof drawables;
  size?: number;
  color?: ColorValue;
}) {
  const drawable = name in symbols ? symbols[name as IconName].android : name;
  return (
    <NativeIcon
      source={drawables[drawable as keyof typeof drawables]}
      size={Math.round(side)}
      {...(color === undefined ? undefined : { tint: color })}
    />
  );
}

/** A colour of the app at another opacity, from 0 to 1. */
export function fade(color: ColorValue, opacity: number) {
  const alpha = Math.round(opacity * 255)
    .toString(16)
    .padStart(2, '0');
  return String(color).slice(0, 7) + alpha;
}

/**
 * The inside of a drop-down menu. A named group opens in place of the others,
 * because Material has no menu beside a menu.
 */
export function MenuContents({
  groups,
  onClose,
}: {
  groups: readonly MenuGroup[];
  onClose(): void;
}) {
  const colors = useColors();
  const [opened, setOpened] = useState<number | null>(null);
  const filled = groups.filter((group) => group.items.length);
  const row = (item: Omit<MenuItem, 'onPress'>, onClick: () => void, key: string) => {
    const color = item.destructive ? colors.danger : colors.ink;
    return (
      <DropdownMenuItem
        key={key}
        enabled={!item.disabled}
        elementColors={{ textColor: color, leadingIconColor: color }}
        onClick={onClick}
      >
        {(item.icon || item.selected !== undefined) && (
          <DropdownMenuItem.LeadingIcon>
            {item.selected ? (
              <Symbol name="check" />
            ) : item.icon ? (
              <Symbol name={item.icon} />
            ) : (
              <Spacer modifiers={[size(24, 24)]} />
            )}
          </DropdownMenuItem.LeadingIcon>
        )}
        <DropdownMenuItem.Text>
          <NativeText maxLines={2} overflow="ellipsis" style={{ typography: 'bodyLarge' }}>
            {item.title}
          </NativeText>
        </DropdownMenuItem.Text>
      </DropdownMenuItem>
    );
  };
  const items = (group: MenuGroup) =>
    group.items.map((item, index) =>
      row(
        item,
        () => {
          onClose();
          item.onPress();
        },
        index + item.title,
      ),
    );
  if (opened !== null && filled[opened]) return items(filled[opened]);
  return filled.map((group, index) => (
    <React.Fragment key={index}>
      {index > 0 && <HorizontalDivider color={colors.bar} />}
      {group.title
        ? row({ title: group.title, icon: group.icon }, () => setOpened(index), group.title)
        : items(group)}
    </React.Fragment>
  ));
}
