import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header } from './header';
import type { Screen as ScreenComponent } from './screen';
import { useSharedStyles } from './shared-styles';
import { useColors } from './theme';

/**
 * The page frame: a top app bar over content. Lists scroll, and tint the bar once
 * something is behind it. Pages marked `fixed` are one composition, sized to the
 * space between the bars. With `cover`, the bar and `art` sit on a deck's colour
 * above the page's sheet.
 */
export function Screen({
  children,
  refresh,
  footer,
  fixed = false,
  cover,
  art,
  ...header
}: React.ComponentProps<typeof ScreenComponent>) {
  const colors = useColors();
  const s = useSharedStyles();
  const insets = useSafeAreaInsets();
  const [scrolled, setScrolled] = useState(false);
  if (fixed)
    return (
      <View
        style={[
          s.safe,
          cover && { backgroundColor: cover.ground },
          { paddingBottom: insets.bottom },
        ]}
      >
        <Header {...header} tint={cover?.text} background={cover?.ground ?? colors.background} />
        <View style={s.fixed}>{children}</View>
        {footer && <View style={s.footer}>{footer}</View>}
      </View>
    );
  return (
    <View style={s.safe}>
      <Header
        {...header}
        tint={cover?.text}
        background={cover?.ground ?? (scrolled ? colors.surface : colors.background)}
      />
      <ScrollView
        contentContainerStyle={[
          cover ? styles.grow : s.content,
          !footer && { paddingBottom: insets.bottom + (cover ? 0 : 32) },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        scrollEventThrottle={32}
        onScroll={
          cover ? undefined : ({ nativeEvent }) => setScrolled(nativeEvent.contentOffset.y > 4)
        }
        refreshControl={
          refresh && (
            <RefreshControl
              refreshing={refresh.busy}
              onRefresh={refresh.run}
              colors={[String(colors.accent)]}
              progressBackgroundColor={colors.raised}
            />
          )
        }
      >
        {cover ? (
          <>
            <View style={[s.art, { backgroundColor: cover.ground }]}>{art}</View>
            {/* The cover shows through the sheet's round corners, wherever it is scrolled. */}
            <View style={[s.corners, { backgroundColor: cover.ground }]} />
            <View style={s.sheet}>
              <View style={[s.content, { paddingTop: 0 }]}>{children}</View>
            </View>
          </>
        ) : (
          children
        )}
      </ScrollView>
      {footer && (
        <View style={[s.bar, { paddingBottom: insets.bottom }]}>
          <View style={s.footer}>{footer}</View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ grow: { flexGrow: 1 } });
