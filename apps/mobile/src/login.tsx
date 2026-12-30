import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View, useWindowDimensions } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { api, developmentAuthEnabled } from './api';
import {
  BrandHeader,
  Button,
  Field,
  Panel,
  Screen,
  colors,
  fonts,
  reportError,
  s,
  Text,
} from './ui';
import { gutter } from './brand';
import { palettes } from './covers';
import { DeckCover } from './deck-cover';
import { Land } from './motion';
import { descenderRoom } from './poster-type';
import { ReleaseStamp } from './release-panel';
import PublicLinks from './public-links';
import { DeletionReceiptNotice } from './account-deletion';
import { useStore } from './store';

const shelf = [
  { name: 'World capitals', color: palettes.blue.ground, drop: 26 },
  { name: 'Everyday Spanish', color: palettes.yellow.ground, drop: 0 },
  { name: 'Italian for travel', color: palettes.red.ground, drop: 34 },
  { name: 'Coffee basics', color: palettes.green.ground, drop: 10 },
];

/** Covers that run off both edges, so the first screen already looks like the app. */
function WelcomeShelf() {
  const { width } = useWindowDimensions();
  const cover = Math.min(168, Math.round(width * 0.38));
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 12,
        marginHorizontal: -gutter,
      }}
    >
      {shelf.map(({ name, color, drop }, index) => (
        <Land key={name} index={index} style={{ paddingTop: drop }}>
          <DeckCover deck={{ id: name, name, color }} width={cover} />
        </Land>
      ))}
    </View>
  );
}

export default function Login() {
  const { deletionBusy } = useStore();
  const [available, setAvailable] = useState<boolean | null>(Platform.OS === 'ios' ? null : false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  useEffect(() => {
    let active = true;
    if (Platform.OS === 'ios')
      void AppleAuthentication.isAvailableAsync()
        .then((value) => {
          if (active) setAvailable(value);
        })
        .catch(() => {
          if (active) setAvailable(false);
        });
    return () => {
      active = false;
    };
  }, []);
  async function signIn(development = false) {
    setBusy(true);
    try {
      if (development) await api.signInDevelopment(email.trim());
      else await api.signInApple();
    } catch (error) {
      if ((error as { code?: string }).code !== 'ERR_REQUEST_CANCELED') reportError(error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen
      leading={<BrandHeader />}
      footer={
        <View style={{ gap: 10 }}>
          {available ? (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={14}
              style={{ width: '100%', height: 56, opacity: busy || deletionBusy ? 0.5 : 1 }}
              onPress={() => {
                if (!busy && !deletionBusy) void signIn();
              }}
            />
          ) : available === null ? (
            <View style={[s.row, { justifyContent: 'center', minHeight: 56 }]}>
              <ActivityIndicator color={colors.ink} />
              <Text style={s.caption}>Getting sign-in ready…</Text>
            </View>
          ) : (
            <Text style={s.body}>
              {Platform.OS === 'ios'
                ? 'Sign in with Apple is not available on this device.'
                : 'Continue on iPhone or iPad with Sign in with Apple.'}
            </Text>
          )}
          <Text style={[s.caption, { textAlign: 'center' }]}>
            {busy ? 'Signing in…' : 'Your library, saved to your account.'}
          </Text>
        </View>
      }
    >
      <DeletionReceiptNotice />
      <WelcomeShelf />
      <View style={{ gap: 12 }}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.3}
          style={{ fontFamily: fonts.poster, fontSize: 62, lineHeight: 63, ...descenderRoom(62) }}
        >
          Remember what you learn
        </Text>
        <Text style={{ fontSize: 18, lineHeight: 26, color: colors.muted }}>
          Turn any subject into a deck, by hand or with AI. Review a few cards a day, even offline.
        </Text>
      </View>
      {developmentAuthEnabled && (
        <Panel>
          <Text style={s.label}>Development environment</Text>
          <Field
            label="Test account email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <Button
            title="Sign in to development"
            variant="secondary"
            loading={busy}
            disabled={!email.includes('@')}
            onPress={() => void signIn(true)}
          />
        </Panel>
      )}
      <ReleaseStamp />
      <PublicLinks />
    </Screen>
  );
}
