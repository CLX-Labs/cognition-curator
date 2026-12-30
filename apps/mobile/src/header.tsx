import React, { useState } from 'react';
import type { ColorValue } from 'react-native';
import { router, Stack, useNavigation } from 'expo-router';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { fonts } from './brand';
import type { MenuItem } from './controls';
import { symbols } from './icon';
import type { IconName } from './icon';
import { sheetRoutes } from './sheet-routes';
import { systemColors as colors } from './theme';

export type HeaderAction = {
  label: string;
  icon?: IconName;
  /** Words instead of a symbol, such as Save. */
  title?: string;
  onPress?(): void;
  /** Opens a system menu instead. Groups are divided by a line. */
  menu?: MenuGroup[];
  /** The page's main action, filled with the accent colour. */
  prominent?: boolean;
  disabled?: boolean;
};
export type MenuGroup = {
  /** Named groups open as a submenu. */
  title?: string;
  icon?: IconName;
  items: MenuItem[];
};
export type HeaderSearch = { placeholder: string; onChange(text: string): void };

const glass = isLiquidGlassAvailable();

// The toolbar reads its children by type, so these are elements and not a component.
const menuActions = (items: MenuItem[]) =>
  items.map((item) => (
    <Stack.Toolbar.MenuAction
      key={item.title}
      icon={item.icon && symbols[item.icon].ios}
      isOn={item.selected}
      destructive={item.destructive}
      disabled={item.disabled}
      onPress={item.onPress}
    >
      {item.title}
    </Stack.Toolbar.MenuAction>
  ));

/** Whether this page is a sheet, or was opened from one. Those have no back button. */
function useInSheet() {
  const navigation = useNavigation();
  const [inSheet] = useState(() => {
    const state = navigation.getState();
    return !!state?.routes.slice(0, state.index + 1).some(({ name }) => name in sheetRoutes);
  });
  return inSheet;
}

/** The system navigation bar of the current page. */
export function Header({
  title,
  name,
  large = false,
  tint = colors.ink,
  symbolTint,
  background,
  left,
  right,
  avatar,
  search,
  back = true,
  gesture = true,
}: {
  title?: string;
  /** What the page is called when the bar shows no title, for back buttons and VoiceOver. */
  name?: string;
  large?: boolean;
  tint?: ColorValue;
  /**
   * Colour of the symbols, where the system's own would not show. Null leaves them
   * to the system for now, and keeps the buttons the page needs to colour them.
   */
  symbolTint?: ColorValue | null;
  /** A solid bar, for pages whose content starts below it. */
  background?: ColorValue;
  left?: HeaderAction[];
  right?: HeaderAction[];
  /** A custom view at the trailing edge. */
  avatar?: React.ReactElement;
  search?: HeaderSearch;
  back?: boolean;
  /** Whether swiping may close the page. Off while there is something to lose. */
  gesture?: boolean;
}) {
  const inSheet = useInSheet();
  // A back button of the bar's own cannot take a colour.
  const ownBack = symbolTint !== undefined && back && !left && !inSheet && router.canGoBack();
  const leading: HeaderAction[] | undefined =
    left ??
    (inSheet
      ? [{ label: 'Close', icon: 'close', onPress: () => router.back() }]
      : ownBack
        ? [{ label: 'Back', icon: 'back', onPress: () => router.back() }]
        : undefined);
  const onCover = !!background && background !== colors.background;
  const actions = (list: HeaderAction[]) =>
    list.map((action) =>
      action.menu ? (
        <Stack.Toolbar.Menu
          key={action.label}
          accessibilityLabel={action.label}
          icon={symbols[action.icon ?? 'more'].ios}
          tintColor={symbolTint ?? undefined}
          disabled={action.disabled}
        >
          {action.menu
            .filter((group) => group.items.length)
            .map((group, index) => (
              <Stack.Toolbar.Menu
                key={group.title ?? index}
                inline={!group.title}
                title={group.title}
                icon={group.icon && symbols[group.icon].ios}
              >
                {menuActions(group.items)}
              </Stack.Toolbar.Menu>
            ))}
        </Stack.Toolbar.Menu>
      ) : (
        <Stack.Toolbar.Button
          key={action.label}
          accessibilityLabel={action.label}
          icon={action.icon && symbols[action.icon].ios}
          variant={action.prominent ? 'prominent' : 'plain'}
          // On a deck's colour the main action takes the text colour, or it would disappear.
          tintColor={
            action.prominent ? (onCover ? tint : colors.accentFill) : (symbolTint ?? undefined)
          }
          style={action.prominent && onCover ? { color: background } : undefined}
          disabled={action.disabled}
          onPress={action.onPress}
        >
          {action.title}
        </Stack.Toolbar.Button>
      ),
    );
  return (
    <>
      <Stack.Screen
        options={{
          title: title ?? name ?? '',
          headerTitle: title ?? '',
          headerBackTitle: 'Back',
          headerShown: true,
          headerLargeTitleEnabled: large,
          headerTransparent: !background,
          headerStyle: background ? { backgroundColor: background } : undefined,
          headerShadowVisible: false,
          // Before Liquid Glass, scrolled content needs a bar behind the title.
          headerBlurEffect: background || glass ? undefined : 'systemChromeMaterial',
          headerTintColor: tint,
          headerBackVisible: back && !ownBack,
          gestureEnabled: gesture,
          headerBackButtonDisplayMode: 'minimal',
          headerTitleStyle: { color: tint },
          headerLargeTitleStyle: { fontFamily: fonts.display, fontSize: 31, color: tint },
          headerSearchBarOptions: search && {
            placeholder: search.placeholder,
            hideWhenScrolling: true,
            autoCapitalize: 'none',
            onChangeText: (event) => search.onChange(event.nativeEvent.text),
            onCancelButtonPress: () => search.onChange(''),
          },
        }}
      />
      {!!leading?.length && <Stack.Toolbar placement="left">{actions(leading)}</Stack.Toolbar>}
      {(!!right?.length || avatar) && (
        <Stack.Toolbar placement="right">
          {actions(right ?? [])}
          {avatar && <Stack.Toolbar.View hidesSharedBackground>{avatar}</Stack.Toolbar.View>}
        </Stack.Toolbar>
      )}
    </>
  );
}
