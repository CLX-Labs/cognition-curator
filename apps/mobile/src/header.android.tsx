import React, { useEffect, useState } from 'react';
import { BackHandler, StatusBar, StyleSheet, TextInput, View, type ColorValue } from 'react-native';
import { router, Stack, useNavigation } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts } from './brand';
import { Button, IconButton, MenuButton } from './controls.android';
import type { Header as HeaderComponent, HeaderAction, HeaderSearch } from './header';
import { Text } from './text';
import { useColors } from './theme';
import { useInSheet } from './use-in-sheet';

export type { HeaderAction, HeaderSearch, MenuGroup } from './header';

const BAR = 64;
/** A symbol's touch target, as wide as Material asks for. */
const TARGET = 48;

/** Whether text on this colour is light. */
const isDark = (color: ColorValue) => {
  const value = Number.parseInt(String(color).slice(1, 7), 16);
  const [red, green, blue] = [value >> 16, (value >> 8) & 255, value & 255] as const;
  return red * 0.299 + green * 0.587 + blue * 0.114 < 140;
};

/** The top app bar of the current page. It lies above the page's content, never over it. */
export function Header({
  title,
  name,
  large: asked = false,
  tint,
  background,
  left,
  right,
  avatar,
  search,
  back = true,
  gesture = true,
}: React.ComponentProps<typeof HeaderComponent>) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const inSheet = useInSheet();
  const navigation = useNavigation();
  // Tabs keep a history too, but leaving a tab is the system's back, not an arrow's.
  const [root] = useState(() => !navigation.getState()?.index);
  const [searching, setSearching] = useState(false);
  const large = asked || root;
  const ground = background ?? colors.background;
  const ink = tint ?? colors.ink;
  const leading: HeaderAction[] = left?.length
    ? left
    : inSheet
      ? [{ label: 'Close', icon: 'close', onPress: () => router.back() }]
      : back && !left && !root
        ? [{ label: 'Back', icon: 'back', onPress: () => router.back() }]
        : [];
  // With something to lose, the system's back asks first, as the cross does.
  const leave = !gesture && focused ? leading[0]?.onPress : undefined;
  useEffect(() => {
    if (!leave) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => subscription.remove();
  }, [leave]);
  const action = (item: HeaderAction) => {
    if (item.menu)
      return (
        <MenuButton
          key={item.label}
          icon={item.icon ?? 'more'}
          label={item.label}
          groups={item.menu}
          color={ink}
          background="transparent"
          size={TARGET}
          disabled={item.disabled}
        />
      );
    const press = item.onPress ?? (() => undefined);
    if (item.title)
      return (
        <Button
          key={item.label}
          fit
          size="compact"
          title={item.title}
          label={item.label}
          // On a deck's colour the main action takes the text colour, or it would disappear.
          variant={
            !item.prominent ? 'ghost' : tint ? (isDark(ground) ? 'onDeep' : 'onPale') : 'primary'
          }
          color={item.prominent ? undefined : ink}
          disabled={item.disabled}
          onPress={press}
        />
      );
    return (
      <IconButton
        key={item.label}
        icon={item.icon ?? 'more'}
        label={item.label}
        color={ink}
        background="transparent"
        size={TARGET}
        disabled={item.disabled}
        onPress={press}
      />
    );
  };
  return (
    <View style={{ paddingTop: insets.top, backgroundColor: ground }}>
      <Stack.Screen options={{ title: title ?? name ?? '', gestureEnabled: gesture }} />
      {focused && (
        <StatusBar barStyle={isDark(ground) ? 'light-content' : 'dark-content'} animated />
      )}
      {search && searching ? (
        <SearchField search={search} onClose={() => setSearching(false)} />
      ) : (
        <View style={styles.bar}>
          {leading.map(action)}
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.3}
            numberOfLines={1}
            adjustsFontSizeToFit={large}
            minimumFontScale={0.7}
            style={[
              styles.title,
              large && styles.large,
              { color: ink, marginLeft: leading.length ? 4 : 12 },
            ]}
          >
            {title ?? ''}
          </Text>
          {search && (
            <IconButton
              icon="search"
              label={'Search: ' + search.placeholder}
              color={ink}
              background="transparent"
              size={TARGET}
              onPress={() => setSearching(true)}
            />
          )}
          {right?.map(action)}
          {avatar && <View style={styles.avatar}>{avatar}</View>}
        </View>
      )}
    </View>
  );
}

/** The bar as a search field. Back leaves it, and clears what was searched for. */
function SearchField({ search, onClose }: { search: HeaderSearch; onClose(): void }) {
  const colors = useColors();
  const [text, setText] = useState('');
  const change = (value: string) => {
    setText(value);
    search.onChange(value);
  };
  const close = () => {
    search.onChange('');
    onClose();
  };
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  });
  return (
    <View style={styles.bar}>
      <View style={[styles.search, { backgroundColor: colors.surface }]}>
        <IconButton
          icon="back"
          label="Close search"
          background="transparent"
          size={TARGET}
          onPress={close}
        />
        <TextInput
          autoFocus
          accessibilityLabel={search.placeholder}
          placeholder={search.placeholder}
          placeholderTextColor={colors.muted}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          selectionHandleColor={colors.accent}
          autoCapitalize="none"
          returnKeyType="search"
          maxFontSizeMultiplier={1.5}
          value={text}
          onChangeText={change}
          style={[styles.query, { color: colors.ink }]}
        />
        {!!text && (
          <IconButton
            icon="close"
            label="Clear search"
            background="transparent"
            size={TARGET}
            onPress={() => change('')}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: BAR, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  title: { flex: 1, fontSize: 20, lineHeight: 28, fontWeight: '600' },
  large: { fontFamily: fonts.display, fontSize: 28, lineHeight: 36 },
  avatar: { width: TARGET, height: TARGET, alignItems: 'center', justifyContent: 'center' },
  search: {
    flex: 1,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 26,
    paddingHorizontal: 2,
  },
  query: { flex: 1, height: 52, paddingVertical: 0, fontSize: 17 },
});
