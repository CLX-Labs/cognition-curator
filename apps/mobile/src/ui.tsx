import React from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { router } from 'expo-router';
import { Alert } from './alert';
import { useStore } from './store';
import { Icon } from './icon';
import { PressScale } from './motion';
import { useSharedStyles } from './shared-styles';
import { Text } from './text';
import { useColors } from './theme';

export { fonts } from './brand';
export { Screen } from './screen';
export { Text } from './text';
export { Button, Choices, IconButton, MenuButton } from './controls';

export function reportError(error: unknown) {
  Alert.alert('Could not finish', error instanceof Error ? error.message : 'Please try again.');
}

/** A small pill when the library needs attention or is offline. Silent otherwise. */
export function SyncNotice() {
  const s = useSharedStyles();
  const { data, syncState, sync } = useStore();
  const issues = data.issues.length;
  if (!issues && syncState !== 'offline') return null;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={
        issues ? issues + ' changes need attention' : 'Offline. Your library is available. Sync now'
      }
      style={s.notice}
      onPress={() => (issues ? router.navigate('/profile/issues') : void sync())}
    >
      <Icon name={issues ? 'alert' : 'offline'} size={16} />
      <Text style={s.noticeText}>{issues ? issues + ' to resolve' : 'Offline'}</Text>
    </PressScale>
  );
}

/** A labelled text box for sheets. Form screens use form.tsx. */
export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  const colors = useColors();
  const s = useSharedStyles();
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.caption}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.faint}
        // Android only; iOS uses the system's.
        cursorColor={colors.accent}
        selectionHandleColor={colors.accent}
        {...props}
        style={[s.input, props.multiline && { minHeight: 88, textAlignVertical: 'top' }, style]}
      />
    </View>
  );
}

/** One visual, a few words and what to do about it. */
export function Empty({
  title,
  detail,
  art,
  action,
}: {
  title: string;
  detail?: string;
  art?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const s = useSharedStyles();
  return (
    <View style={s.empty}>
      {art}
      <Text accessibilityRole="header" style={s.emptyTitle}>
        {title}
      </Text>
      {!!detail && <Text style={[s.body, { textAlign: 'center' }]}>{detail}</Text>}
      {action && <View style={{ marginTop: 8, alignSelf: 'stretch' }}>{action}</View>}
    </View>
  );
}
