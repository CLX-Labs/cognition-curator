import React, { useState } from 'react';

import { router } from 'expo-router';
import {
  ActionRow,
  FormScreen,
  LinkRow,
  Note,
  PickerRow,
  Section,
  Showcase,
  ValueRow,
} from '../../src/form';
import { appearanceChoices, chooseAppearance, savedAppearance } from '../../src/appearance';
import { shareJSON } from '../../src/export';
import { ProfileHeader } from '../../src/profile-editor';
import PublicLinks from '../../src/public-links';
import { services } from '../../src/services';
import { useStore } from '../../src/store';
import { TokenRow } from '../../src/tokens-ui';
import { reportError } from '../../src/ui';
import { Alert } from '../../src/alert';

export default function ProfileScreen() {
  const { session, data, repository, signOut, sync, syncState, syncError, widgetError } =
    useStore();
  const [appearance, setAppearance] = useState(savedAppearance);
  const [busy, setBusy] = useState<string | null>(null);
  async function run(label: string, action: () => Promise<unknown>) {
    setBusy(label);
    try {
      await action();
    } catch (cause) {
      reportError(cause);
    } finally {
      setBusy(null);
    }
  }
  return (
    <FormScreen title="You">
      <Showcase>
        <ProfileHeader email={session?.user.email ?? null} />
      </Showcase>
      <Section>
        <LinkRow title="Edit profile" icon="pencil" onPress={() => router.push('/profile/edit')} />
        <TokenRow />
        <PickerRow
          title="Appearance"
          icon="contrast"
          options={appearanceChoices}
          selected={appearance}
          onSelect={(choice) => {
            chooseAppearance(choice);
            setAppearance(choice);
          }}
        />
      </Section>
      <Section>
        <LinkRow title="Friends" icon="people" onPress={() => router.push('/friends')} />
        <LinkRow
          title="Categories & review rules"
          icon="sliders"
          onPress={() => router.push('/categories')}
        />
        <LinkRow
          title="Marketplace"
          icon="external"
          label="Marketplace and publications"
          onPress={() => router.dismissTo({ pathname: '/decks', params: { side: 'discover' } })}
        />
        <LinkRow
          title="Downloads & practice privacy"
          icon="download"
          onPress={() => router.push('/marketplace/downloads')}
        />
      </Section>
      <Section
        title="Library"
        footer={
          data.pending
            ? data.pending + ' changes waiting to synchronize. They are saved on this device.'
            : undefined
        }
      >
        {data.issues.length > 0 ? (
          <LinkRow
            title="Needs attention"
            icon="alert"
            value={String(data.issues.length)}
            onPress={() => router.push('/profile/issues')}
          />
        ) : (
          <ValueRow
            title="Status"
            value={
              syncState === 'offline' ? 'Offline' : data.pending ? 'Sync pending' : 'Up to date'
            }
          />
        )}
        {!!widgetError && <Note tone="danger">{'Widget refresh unavailable: ' + widgetError}</Note>}
        {!!syncError && <Note tone="danger">{syncError}</Note>}
        <ActionRow
          title="Sync now"
          icon="sync"
          loading={syncState === 'syncing'}
          disabled={busy !== null}
          onPress={() => void sync()}
        />
        <ActionRow
          title="Export"
          label="Export your cards, reviews and saved drafts"
          icon="share"
          loading={busy === 'export'}
          disabled={busy !== null}
          onPress={() =>
            void run('export', async () => {
              if (repository) await shareJSON('recollect-library', await repository.exportData());
            })
          }
        />
        {services.legacyLibrary && (
          <LinkRow
            title="Recover an old library"
            icon="library"
            onPress={() => router.push('/profile/recovery')}
          />
        )}
      </Section>
      <Section>
        <LinkRow title="AI permission" icon="spark" onPress={() => router.push('/profile/ai')} />
        <LinkRow title="App version" icon="info" onPress={() => router.push('/profile/version')} />
        <PublicLinks />
      </Section>
      <Section>
        <ActionRow
          title="Sign out"
          disabled={busy !== null}
          onPress={() =>
            Alert.alert(
              'Sign out of this account?',
              data.pending
                ? 'Your pending changes remain on this device. Sign back into this same account to synchronize them.'
                : 'Your local library stays on this device, isolated from other accounts.',
              [
                { text: 'Stay signed in', style: 'cancel' },
                {
                  text: 'Sign out',
                  style: 'destructive',
                  onPress: () => void run('signout', signOut),
                },
              ],
            )
          }
        />
        <ActionRow
          title="Delete account…"
          destructive
          onPress={() => router.push('/profile/delete')}
        />
      </Section>
    </FormScreen>
  );
}
