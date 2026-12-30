import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import type { Profile, ProfileUpdate } from '@recollect/contracts';
import Avatar from './avatar';
import { ActionRow, FieldRow, FormScreen, Note, Section, Showcase } from './form';
import { useProfile } from './profile';
import { chooseProfilePhoto } from './profile-photo';
import { Text } from './ui';
import { useSharedStyles } from './shared-styles';

/** Who is signed in, at the top of You. */
export function ProfileHeader({ email }: { email: string | null }) {
  const s = useSharedStyles();
  const { profile, error, refresh } = useProfile();
  useFocusEffect(
    useCallback(() => {
      void refresh(true);
    }, [refresh]),
  );
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Avatar name={profile.name} photoDataUrl={profile.photoDataUrl} size={88} />
      <Text style={[s.sectionTitle, { marginTop: 8 }]}>{profile.name}</Text>
      <Text selectable style={s.caption}>
        {error ?? email ?? 'Signed in with Apple'}
      </Text>
    </View>
  );
}

export default function ProfileEditor() {
  const { profile, save } = useProfile();
  return <EditProfile key={profile.id} initial={profile} save={save} close={() => router.back()} />;
}

function EditProfile({
  initial,
  save,
  close,
}: {
  initial: Profile;
  save(patch: ProfileUpdate): Promise<void>;
  close(): void;
}) {
  const [baseline] = useState(initial);
  const [name, setName] = useState(baseline.name);
  const [photo, setPhoto] = useState(baseline.photoDataUrl);
  const [busy, setBusy] = useState<'photo' | 'save' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const trimmed = name.trim();
  const dirty = trimmed !== baseline.name || photo !== baseline.photoDataUrl;
  async function pickPhoto() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy('photo');
    setError(null);
    try {
      const chosen = await chooseProfilePhoto();
      if (mounted.current && chosen) setPhoto(chosen);
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error
            ? cause.message
            : 'This photo could not be opened. Try another image.',
        );
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(null);
    }
  }
  async function submit() {
    if (inFlight.current || !dirty || !trimmed) return;
    inFlight.current = true;
    setBusy('save');
    setError(null);
    try {
      await save({
        ...(trimmed !== baseline.name ? { name: trimmed } : {}),
        ...(photo !== baseline.photoDataUrl ? { photoDataUrl: photo } : {}),
      });
      if (mounted.current) close();
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error ? cause.message : 'Your profile could not save. Try again.',
        );
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(null);
    }
  }
  return (
    <FormScreen
      title="Edit profile"
      left={[{ label: 'Cancel', icon: 'close', disabled: busy !== null, onPress: close }]}
      right={[
        {
          label: 'Save profile',
          title: 'Save',
          prominent: true,
          disabled: busy !== null || !dirty || !trimmed,
          onPress: () => void submit(),
        },
      ]}
    >
      <Showcase>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
          disabled={busy !== null}
          onPress={() => void pickPhoto()}
        >
          <Avatar name={name} photoDataUrl={photo} size={112} />
        </Pressable>
      </Showcase>
      <Section footer="Your name and photo are saved to your Recollect account.">
        <FieldRow
          label="Your name"
          value={name}
          onChangeText={setName}
          maxLength={100}
          autoCapitalize="words"
          editable={busy === null}
          onSubmitEditing={() => void submit()}
        />
        <ActionRow
          title={photo ? 'Change photo' : 'Choose photo'}
          icon="image"
          onPress={() => void pickPhoto()}
          loading={busy === 'photo'}
          disabled={busy !== null}
        />
        {!!photo && (
          <ActionRow
            title="Remove photo"
            icon="trash"
            destructive
            disabled={busy !== null}
            onPress={() => setPhoto(null)}
          />
        )}
        {!!error && <Note tone="danger">{error}</Note>}
      </Section>
    </FormScreen>
  );
}
