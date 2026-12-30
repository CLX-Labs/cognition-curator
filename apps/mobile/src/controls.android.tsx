import React, { useState } from 'react';
import { PixelRatio, View, type ColorValue } from 'react-native';
import {
  Button as NativeButton,
  CircularProgressIndicator,
  DropdownMenu,
  FilledIconButton,
  Row,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Spacer,
  Text as NativeText,
} from '@expo/ui/jetpack-compose';
import {
  fillMaxWidth,
  height as heightModifier,
  semantics,
  size as sizeModifier,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { ComposeHost, fade, MenuContents, Symbol } from './compose.android';
import type * as Base from './controls';
import { ink, white } from './covers';
import type { MenuGroup } from './header';
import { useColors, type Colors } from './theme';

export type { MenuItem } from './controls';

/** Material 3 controls for use inside React Native layouts. Form screens use form.tsx. */

type ButtonProps = React.ComponentProps<typeof Base.Button>;

const buttonLook = (
  colors: Colors,
  variant: NonNullable<ButtonProps['variant']>,
): { fill: ColorValue; text: ColorValue } =>
  ({
    primary: { fill: colors.accentFill, text: colors.onFill },
    secondary: { fill: colors.surface, text: colors.ink },
    solid: { fill: colors.ink, text: colors.onInk },
    // On a deck's colour, which is the same in light and dark.
    onDeep: { fill: white, text: ink },
    onPale: { fill: ink, text: white },
    danger: { fill: colors.dangerFill, text: colors.onFill },
    ghost: { fill: 'transparent', text: colors.ink },
  })[variant];

/** The height of a one-line control at the user's text size, known before Compose measures it. */
export const controlHeight = (atLeast: number, line: number, padding: number) =>
  Math.max(atLeast, Math.ceil(line * PixelRatio.getFontScale()) + padding);

/** A button with a visible title. Fills its container unless `fit` is set. */
export function Button({
  title,
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  size = 'normal',
  color,
  fit = false,
}: ButtonProps) {
  const colors = useColors();
  const look = buttonLook(colors, variant);
  const compact = size === 'compact';
  const height = compact ? controlHeight(40, 20, 16) : controlHeight(56, 24, 24);
  const text = color ?? look.text;
  // Disabled, it is a veil of what is legible on the page or the deck behind it.
  const onCover = variant === 'onDeep' || variant === 'onPale';
  const resting = onCover ? look.fill : (color ?? colors.ink);
  return (
    <ComposeHost
      matchContents={fit ? { horizontal: true } : false}
      style={[{ height }, fit ? { alignSelf: 'center' } : { alignSelf: 'stretch' }]}
    >
      <NativeButton
        enabled={!disabled}
        // A busy button keeps its colours and drops its presses.
        onClick={loading ? undefined : onPress}
        colors={{
          containerColor: look.fill,
          contentColor: text,
          disabledContainerColor:
            variant === 'ghost' ? 'transparent' : fade(resting, onCover ? 0.16 : 0.07),
          disabledContentColor: fade(resting, 0.45),
        }}
        contentPadding={{ start: compact ? 16 : 24, end: compact ? 16 : 24, top: 0, bottom: 0 }}
        modifiers={[
          ...(fit ? [] : [fillMaxWidth()]),
          heightModifier(height),
          semantics({ contentDescription: label ?? title }),
        ]}
      >
        {loading ? (
          <CircularProgressIndicator
            color={text}
            trackColor="transparent"
            strokeWidth={2.5}
            modifiers={[sizeModifier(20, 20)]}
          />
        ) : icon ? (
          <Symbol name={icon} size={compact ? 18 : 22} />
        ) : null}
        {(loading || icon) && <Spacer modifiers={[width(8)]} />}
        <NativeText
          maxLines={1}
          overflow="ellipsis"
          style={{ typography: compact ? 'labelLarge' : 'titleMedium', fontWeight: '600' }}
        >
          {title}
        </NativeText>
      </NativeButton>
    </ComposeHost>
  );
}

/** Behind a symbol that has no fill of its own: a veil of its colour, on any deck. */
const veil = (color: ColorValue) => fade(color, 0.1);

/** A round symbol button. */
export function IconButton({
  icon,
  label,
  hint,
  onPress,
  color,
  background: fill,
  disabled = false,
  size = 44,
  style,
}: React.ComponentProps<typeof Base.IconButton>) {
  const colors = useColors();
  const content = color ?? colors.ink;
  return (
    <ComposeHost style={[{ width: size, height: size }, style]}>
      <FilledIconButton
        enabled={!disabled}
        onClick={onPress}
        colors={{
          containerColor: fill ?? veil(content),
          contentColor: content,
          disabledContainerColor: fill ?? veil(content),
          disabledContentColor: fade(content, 0.38),
        }}
        modifiers={[
          sizeModifier(size, size),
          semantics({ contentDescription: hint ? label + '. ' + hint : label }),
        ]}
      >
        <Symbol name={icon} size={size * 0.5} />
      </FilledIconButton>
    </ComposeHost>
  );
}

/** A symbol or a labelled pill that opens a drop-down menu. */
export function MenuButton({
  title,
  icon,
  label,
  items,
  groups = [{ items: [...(items ?? [])] }],
  color,
  background: fill,
  disabled = false,
  size = 44,
  style,
}: Omit<React.ComponentProps<typeof Base.MenuButton>, 'items'> & {
  items?: React.ComponentProps<typeof Base.MenuButton>['items'];
  /** For the app bar, whose menus have parts. */
  groups?: readonly MenuGroup[];
  background?: ColorValue;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const content = color ?? colors.ink;
  const height = controlHeight(44, 20, 18);
  const show = () => setOpen(true);
  const close = () => setOpen(false);
  return (
    <ComposeHost
      matchContents={title ? { horizontal: true } : false}
      style={[title ? { height } : { width: size, height: size }, style]}
    >
      <DropdownMenu expanded={open} onDismissRequest={close} color={colors.raised}>
        <DropdownMenu.Trigger>
          {title ? (
            <NativeButton
              enabled={!disabled}
              onClick={show}
              colors={{
                containerColor: colors.surface,
                contentColor: content,
                disabledContainerColor: colors.surface,
                disabledContentColor: fade(content, 0.38),
              }}
              contentPadding={{ start: 14, end: 8, top: 0, bottom: 0 }}
              modifiers={[heightModifier(height), semantics({ contentDescription: label })]}
            >
              <Symbol name={icon} size={20} />
              <Spacer modifiers={[width(8)]} />
              <NativeText
                maxLines={1}
                overflow="ellipsis"
                style={{ typography: 'labelLarge', fontWeight: '600' }}
              >
                {title}
              </NativeText>
              <Symbol name="arrow_drop_down" />
            </NativeButton>
          ) : (
            <FilledIconButton
              enabled={!disabled}
              onClick={show}
              colors={{
                containerColor: fill ?? veil(content),
                contentColor: content,
                disabledContainerColor: fill ?? veil(content),
                disabledContentColor: fade(content, 0.38),
              }}
              modifiers={[sizeModifier(size, size), semantics({ contentDescription: label })]}
            >
              <Symbol name={icon} size={size * 0.5} />
            </FilledIconButton>
          )}
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {/* Starts at the first level each time it opens. */}
          <MenuContents key={String(open)} groups={groups} onClose={close} />
        </DropdownMenu.Items>
      </DropdownMenu>
    </ComposeHost>
  );
}

/** One choice from a short set, as segmented buttons. */
export function Choices<Value extends string | number | null>({
  options,
  selected,
  onSelect,
  disabled = false,
  label,
}: {
  options: readonly { value: Value; title: string; label?: string }[];
  selected: Value;
  onSelect(value: Value): void;
  disabled?: boolean;
  label: string;
}) {
  const colors = useColors();
  return (
    <View accessibilityLabel={label} style={{ alignSelf: 'stretch' }}>
      <ComposeHost style={{ height: controlHeight(48, 20, 28) }}>
        <SingleChoiceSegmentedButtonRow modifiers={[fillMaxWidth()]}>
          {options.map((option) => (
            <SegmentedButton
              key={String(option.value)}
              selected={option.value === selected}
              enabled={!disabled}
              onClick={() => {
                if (option.value !== selected) onSelect(option.value);
              }}
              colors={{
                activeContainerColor: colors.ink,
                activeContentColor: colors.onInk,
                activeBorderColor: colors.ink,
                inactiveContainerColor: 'transparent',
                inactiveContentColor: colors.ink,
                inactiveBorderColor: colors.bar,
              }}
              modifiers={[semantics({ contentDescription: option.label ?? option.title })]}
            >
              <SegmentedButton.Label>
                <Row>
                  <NativeText
                    maxLines={1}
                    softWrap={false}
                    style={{ typography: 'labelLarge', fontWeight: '600' }}
                  >
                    {option.title}
                  </NativeText>
                </Row>
              </SegmentedButton.Label>
            </SegmentedButton>
          ))}
        </SingleChoiceSegmentedButtonRow>
      </ComposeHost>
    </View>
  );
}
