import React from 'react';
import { View } from 'react-native';
import { AI_CONSENT_TEXT } from './ai-consent';
import type { useAIConsent } from './ai-consent-ui';
import { Icon } from './icon';
import { Sheet } from './sheet';
import { Button, Text } from './ui';
import { useSharedStyles } from './shared-styles';
import { useColors } from './theme';

/** Shown the first time someone asks for suggestions, before anything is sent. */
export function AIConsentSheet({
  open,
  onClose,
  consent,
}: {
  open: boolean;
  onClose(): void;
  consent: ReturnType<typeof useAIConsent>;
}) {
  const colors = useColors();
  const s = useSharedStyles();
  return (
    <Sheet
      open={open}
      title="Before you generate with AI"
      onClose={onClose}
      detents={['large']}
      footer={
        <>
          <Button
            title="Allow sharing with Anthropic"
            loading={consent.busy}
            disabled={!consent.loaded || consent.busy}
            onPress={() => void consent.setAllowed(true)}
          />
          <Button title="Not now" variant="ghost" onPress={onClose} />
        </>
      }
    >
      {(
        [
          ['spark', AI_CONSENT_TEXT.sent],
          ['people', AI_CONSENT_TEXT.excluded],
          ['sliders', AI_CONSENT_TEXT.control],
        ] as const
      ).map(([icon, text]) => (
        <View key={icon} style={[s.row, { alignItems: 'flex-start', gap: 16 }]}>
          <Icon name={icon} size={26} color={colors.accent} />
          <Text style={[s.body, { flex: 1, color: colors.ink }]}>{text}</Text>
        </View>
      ))}
      {!!consent.error && (
        <Text accessibilityRole="alert" style={[s.body, { color: colors.danger }]}>
          {consent.error}
        </Text>
      )}
    </Sheet>
  );
}
