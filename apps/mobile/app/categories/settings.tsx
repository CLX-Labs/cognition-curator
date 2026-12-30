import React, { useRef, useState } from 'react';

import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '../../src/store';
import { cadenceDraft, parseCadence, settingsInput } from '../../src/category-model';
import { ActionRow, FieldRow, FormScreen, LinkRow, Section, ToggleRow } from '../../src/form';
import { CadenceEditor } from '../../src/review-settings-ui';
import { reportError } from '../../src/ui';
import { useActionScope } from '../../src/use-action-scope';
import { Alert } from '../../src/alert';

export default function CategorySettings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CategorySettingsSession key={id} categoryId={id} />;
}

function CategorySettingsSession({ categoryId }: { categoryId: string }) {
  const { data, repository, mutate } = useStore();
  const actionScope = useActionScope(repository?.ownerId);
  const [baseline] = useState(data.reviewSettings);
  const current = data.reviewSettings?.categories.find((category) => category.id === categoryId);
  const [formOwner] = useState(repository?.ownerId);
  const [name, setName] = useState(current?.name ?? '');
  const [enabled, setEnabled] = useState(current?.reviewEnabled ?? true);
  const [inherit, setInherit] = useState(!current?.cadence);
  const [draft, setDraft] = useState(() =>
    cadenceDraft(current?.cadence ?? data.reviewSettings?.cadence),
  );
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const parsed = parseCadence(draft);
  async function save() {
    const live = actionScope();
    if (!live() || !current || !name.trim() || (!inherit && !parsed) || saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await mutate(async (repo) => {
        if (!live() || repo.ownerId !== formOwner)
          throw new Error('The signed-in account changed. Reopen this category.');
        const latest = (await repo.snapshot()).reviewSettings;
        if (!live()) return;
        if (
          !baseline ||
          !latest ||
          JSON.stringify(settingsInput(latest, repo.ownerId)) !==
            JSON.stringify(settingsInput(baseline, repo.ownerId))
        )
          throw new Error(
            'Your categories changed while these settings were open. Close and reopen them before saving.',
          );
        const { id, reviewEnabled, cadence, deckCategories } = baseline;
        return repo.saveReviewSettings(
          {
            id,
            reviewEnabled,
            cadence,
            deckCategories,
            categories: baseline.categories.map((category) =>
              category.id === categoryId
                ? {
                    ...category,
                    name: name.trim(),
                    reviewEnabled: enabled,
                    cadence: inherit ? null : parsed,
                  }
                : category,
            ),
          },
          latest,
        );
      });
      if (live()) router.back();
    } catch (error) {
      if (live()) reportError(error);
    } finally {
      if (live()) {
        saving.current = false;
        setBusy(false);
      }
    }
  }
  function remove() {
    const live = actionScope();
    if (!live() || saving.current) return;
    Alert.alert(
      'Remove this category?',
      'Its decks move to Uncategorized and follow your global review rules. Cards and review history stay in your library.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove category',
          style: 'destructive',
          onPress: () => {
            if (!live() || saving.current) return;
            saving.current = true;
            setBusy(true);
            void mutate((repo) => {
              if (!live() || repo.ownerId !== formOwner)
                throw new Error('The signed-in account changed.');
              return repo.removeCategory(categoryId);
            })
              .then(() => {
                if (live()) router.dismissTo('/categories');
              })
              .catch((error) => {
                if (live()) reportError(error);
              })
              .finally(() => {
                if (live()) {
                  saving.current = false;
                  setBusy(false);
                }
              });
          },
        },
      ],
    );
  }
  return (
    <FormScreen
      title="Category rules"

      right={[
        {
          label: 'Save category rules',
          title: 'Save',
          prominent: true,
          disabled: busy || !name.trim() || (!inherit && !parsed),
          onPress: () => void save(),
        },
      ]}
    >
      <Section>
        <FieldRow
          label="Category name"
          value={name}
          maxLength={100}
          editable={!busy}
          onChangeText={setName}
        />
      </Section>
      <Section footer="Turn off to pause this category. Its decks and practice history stay put.">
        <ToggleRow
          title="Scheduled reviews"
          icon="today"
          value={enabled}
          disabled={busy}
          onChange={setEnabled}
        />
      </Section>
      <Section footer="Follow your default cadence, including future changes to it.">
        <ToggleRow
          title="Use global spacing"
          icon="sliders"
          value={inherit}
          disabled={busy}
          onChange={setInherit}
        />
        {inherit && (
          <LinkRow title="Review rules" onPress={() => router.push('/review-settings')} />
        )}
      </Section>
      {!inherit && (
        <CadenceEditor value={draft} onChange={setDraft} disabled={busy} valid={!!parsed} />
      )}
      <Section>
        <ActionRow
          title="Remove category"
          icon="trash"
          destructive
          disabled={busy}
          onPress={remove}
        />
      </Section>
    </FormScreen>
  );
}
