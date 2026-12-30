import React, { useRef, useState } from 'react';
import { router } from 'expo-router';
import { useStore } from '../src/store';
import { cadenceDraft, parseCadence, settingsInput } from '../src/category-model';
import { FormScreen, Section, ToggleRow } from '../src/form';
import { CadenceEditor } from '../src/review-settings-ui';
import { reportError } from '../src/ui';
import { useActionScope } from '../src/use-action-scope';

export default function ReviewSettingsScreen() {
  const { repository, data, mutate } = useStore();
  const actionScope = useActionScope(repository?.ownerId);
  const [formOwner] = useState(repository?.ownerId);
  const [baseline] = useState(data.reviewSettings);
  const [enabled, setEnabled] = useState(data.reviewSettings?.reviewEnabled ?? true);
  const [draft, setDraft] = useState(() => cadenceDraft(data.reviewSettings?.cadence));
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const parsed = parseCadence(draft);
  async function save() {
    const live = actionScope();
    if (!live() || !parsed || saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await mutate(async (repo) => {
        if (!live() || repo.ownerId !== formOwner)
          throw new Error('The signed-in account changed. Reopen these settings.');
        const latest = (await repo.snapshot()).reviewSettings;
        if (!live()) return;
        if (
          JSON.stringify(settingsInput(latest, repo.ownerId)) !==
          JSON.stringify(settingsInput(baseline, repo.ownerId))
        )
          throw new Error(
            'Your review rules changed while this page was open. Go back and reopen them before saving.',
          );
        await repo.saveReviewSettings(
          { ...settingsInput(baseline, repo.ownerId), reviewEnabled: enabled, cadence: parsed },
          latest ?? undefined,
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
  return (
    <FormScreen
      title="Review rules"
      right={[
        {
          label: 'Save review rules',
          title: 'Save',
          prominent: true,
          disabled: !parsed || busy,
          onPress: () => void save(),
        },
      ]}
    >
      <Section footer="Turn off to pause the due queue across all categories and uncategorized decks. Practice stays available.">
        <ToggleRow
          title="Scheduled reviews"
          icon="today"
          value={enabled}
          onChange={setEnabled}
          disabled={busy}
        />
      </Section>
      <CadenceEditor value={draft} onChange={setDraft} disabled={busy} valid={!!parsed} />
    </FormScreen>
  );
}
